"""Pure mathematical helpers for Bayesian inventory-model updates.

The inventory model has two relationship matrices:

``A[ingredient, component]``
    Amount of an ingredient consumed by one unit of a component.

``B[component, item]``
    Amount of a component consumed by one sale of an item.

This module deliberately contains no database or worker code.  Database rows can
be converted to dense matrices with :func:`relationship_rows_to_matrices`, after
which the update functions operate only on NumPy arrays.

An update to an ingredient row of ``A`` generally creates covariance between
component coefficients.  A relationship table containing only one variance per
row can store the diagonal of that covariance, but not its off-diagonal terms.
Callers that need exact sequential/batch equivalence across persisted updates
must therefore persist the complete active covariance separately.
"""

from __future__ import annotations

from dataclasses import dataclass
from math import erf, log, pi, sqrt
from typing import Any, Hashable, Iterable, Mapping, Sequence

import numpy as np
from numpy.typing import ArrayLike, NDArray


FloatArray = NDArray[np.float64]


@dataclass(frozen=True)
class GaussianVectorPosterior:
    """Posterior parameters for a vector-valued Gaussian coefficient."""

    mean: FloatArray
    covariance: FloatArray


@dataclass(frozen=True)
class GaussianScalarPosterior:
    """Posterior parameters for a scalar Gaussian coefficient."""

    mean: float
    variance: float


@dataclass(frozen=True)
class RelationshipMatrices:
    """Dense representation of a sparse relationship table.

    ``active_mask`` distinguishes modeled relationships from structural zeros.
    Missing table pairs are structural zeros and have zero mean and variance.
    """

    mean: FloatArray
    variance: FloatArray
    active_mask: NDArray[np.bool_]
    row_ids: tuple[Hashable, ...]
    column_ids: tuple[Hashable, ...]


@dataclass(frozen=True)
class BUpdateGateResult:
    """Individual decisions behind the safety gate for a live ``B`` update."""

    blocking_period_passed: bool
    posterior_shift_passed: bool
    cosine_alignment_passed: bool
    sales_volume_passed: bool
    component_certainty_passed: bool
    prediction_improved: bool

    @property
    def should_update(self) -> bool:
        return all(
            (
                self.blocking_period_passed,
                self.posterior_shift_passed,
                self.cosine_alignment_passed,
                self.sales_volume_passed,
                self.component_certainty_passed,
                self.prediction_improved,
            )
        )


def _as_float_array(value: ArrayLike, name: str, *, ndim: int | None = None) -> FloatArray:
    array = np.asarray(value, dtype=np.float64)
    if ndim is not None and array.ndim != ndim:
        raise ValueError(f"{name} must have {ndim} dimensions; got shape {array.shape}")
    if not np.all(np.isfinite(array)):
        raise ValueError(f"{name} must contain only finite values")
    return array


def _as_vector(value: ArrayLike, name: str) -> FloatArray:
    return _as_float_array(value, name, ndim=1)


def _symmetrize(matrix: FloatArray) -> FloatArray:
    return (matrix + matrix.T) / 2.0


def _validate_positive_definite(matrix: FloatArray, name: str) -> None:
    if matrix.ndim != 2 or matrix.shape[0] != matrix.shape[1]:
        raise ValueError(f"{name} must be square; got shape {matrix.shape}")
    if not np.allclose(matrix, matrix.T, rtol=1e-10, atol=1e-12):
        raise ValueError(f"{name} must be symmetric")
    try:
        np.linalg.cholesky(matrix)
    except np.linalg.LinAlgError as exc:
        raise ValueError(f"{name} must be positive definite") from exc


def _observation_covariance(value: ArrayLike | float, size: int, name: str) -> FloatArray:
    covariance = np.asarray(value, dtype=np.float64)
    if covariance.ndim == 0:
        scalar = float(covariance)
        if not np.isfinite(scalar) or scalar <= 0.0:
            raise ValueError(f"{name} must be positive and finite")
        result = np.eye(size, dtype=np.float64) * scalar
    elif covariance.ndim == 1:
        if covariance.shape != (size,):
            raise ValueError(f"{name} diagonal must have shape ({size},)")
        if not np.all(np.isfinite(covariance)) or np.any(covariance <= 0.0):
            raise ValueError(f"{name} diagonal must be positive and finite")
        result = np.diag(covariance)
    elif covariance.ndim == 2:
        if covariance.shape != (size, size):
            raise ValueError(f"{name} must have shape ({size}, {size})")
        result = _as_float_array(covariance, name, ndim=2)
    else:
        raise ValueError(f"{name} must be a scalar, diagonal vector, or square matrix")
    _validate_positive_definite(result, name)
    return result


def relationship_rows_to_matrices(
    rows: Iterable[Mapping[str, Any]],
    *,
    row_key: str,
    column_key: str,
    mean_key: str,
    variance_key: str,
    row_ids: Sequence[Hashable] | None = None,
    column_ids: Sequence[Hashable] | None = None,
) -> RelationshipMatrices:
    """Convert relationship-table records into dense means, variances, and a mask.

    ID order can be supplied explicitly to align several matrices.  If omitted,
    IDs are inferred in first-seen order.  Duplicate relationship pairs and rows
    referring to IDs outside an explicitly supplied domain are rejected.
    """

    materialized_rows = list(rows)
    inferred_rows = tuple(dict.fromkeys(row[row_key] for row in materialized_rows))
    inferred_columns = tuple(dict.fromkeys(row[column_key] for row in materialized_rows))
    selected_rows = tuple(inferred_rows if row_ids is None else row_ids)
    selected_columns = tuple(inferred_columns if column_ids is None else column_ids)

    if len(set(selected_rows)) != len(selected_rows):
        raise ValueError("row_ids must be unique")
    if len(set(selected_columns)) != len(selected_columns):
        raise ValueError("column_ids must be unique")

    row_positions = {identifier: index for index, identifier in enumerate(selected_rows)}
    column_positions = {
        identifier: index for index, identifier in enumerate(selected_columns)
    }
    shape = (len(selected_rows), len(selected_columns))
    means = np.zeros(shape, dtype=np.float64)
    variances = np.zeros(shape, dtype=np.float64)
    active_mask = np.zeros(shape, dtype=np.bool_)

    for row in materialized_rows:
        row_id = row[row_key]
        column_id = row[column_key]
        if row_id not in row_positions:
            raise ValueError(f"unknown {row_key}: {row_id!r}")
        if column_id not in column_positions:
            raise ValueError(f"unknown {column_key}: {column_id!r}")
        position = (row_positions[row_id], column_positions[column_id])
        if active_mask[position]:
            raise ValueError(f"duplicate relationship pair: ({row_id!r}, {column_id!r})")

        mean = float(row[mean_key])
        variance = float(row[variance_key])
        if not np.isfinite(mean):
            raise ValueError(f"{mean_key} must be finite at pair ({row_id!r}, {column_id!r})")
        if not np.isfinite(variance) or variance < 0.0:
            raise ValueError(
                f"{variance_key} must be finite and nonnegative at pair "
                f"({row_id!r}, {column_id!r})"
            )
        means[position] = mean
        variances[position] = variance
        active_mask[position] = True

    return RelationshipMatrices(
        mean=means,
        variance=variances,
        active_mask=active_mask,
        row_ids=selected_rows,
        column_ids=selected_columns,
    )


def relationship_matrices_to_rows(
    relationships: RelationshipMatrices,
    *,
    row_key: str,
    column_key: str,
    mean_key: str,
    variance_key: str,
) -> list[dict[str, Any]]:
    """Convert active dense coefficients back to relationship-table records."""

    shape = (len(relationships.row_ids), len(relationships.column_ids))
    if relationships.mean.shape != shape or relationships.variance.shape != shape:
        raise ValueError("relationship mean and variance shapes must match their ID domains")
    if relationships.active_mask.shape != shape:
        raise ValueError("active_mask shape must match the relationship matrices")

    records: list[dict[str, Any]] = []
    for row_index, column_index in np.argwhere(relationships.active_mask):
        records.append(
            {
                row_key: relationships.row_ids[int(row_index)],
                column_key: relationships.column_ids[int(column_index)],
                mean_key: float(relationships.mean[row_index, column_index]),
                variance_key: float(relationships.variance[row_index, column_index]),
            }
        )
    return records


def diagonal_row_covariance(variances: ArrayLike, active_mask: ArrayLike) -> FloatArray:
    """Build an active coefficient covariance from per-relationship variances."""

    variance_vector = _as_vector(variances, "variances")
    mask = np.asarray(active_mask, dtype=np.bool_)
    if mask.ndim != 1 or mask.shape != variance_vector.shape:
        raise ValueError("active_mask must be a vector with the same shape as variances")
    active_variances = variance_vector[mask]
    if np.any(active_variances <= 0.0):
        raise ValueError("all active variances must be positive")
    return np.diag(active_variances)


def compute_component_demand(
    item_component_matrix: ArrayLike,
    item_sales: ArrayLike,
    component_modifications: ArrayLike,
) -> FloatArray:
    """Compute ``c = B @ s + m`` for one inventory interval."""

    matrix = _as_float_array(item_component_matrix, "item_component_matrix", ndim=2)
    sales = _as_vector(item_sales, "item_sales")
    modifications = _as_vector(component_modifications, "component_modifications")
    if matrix.shape != (modifications.size, sales.size):
        raise ValueError(
            "item_component_matrix must have shape "
            f"({modifications.size}, {sales.size}); got {matrix.shape}"
        )
    return matrix @ sales + modifications


def compute_predicted_ingredient_depletion(
    component_ingredient_matrix: ArrayLike,
    component_demand: ArrayLike,
) -> FloatArray:
    """Compute predicted ingredient depletion ``A @ c``."""

    matrix = _as_float_array(
        component_ingredient_matrix, "component_ingredient_matrix", ndim=2
    )
    demand = _as_vector(component_demand, "component_demand")
    if matrix.shape[1] != demand.size:
        raise ValueError("component demand length must equal the number of A columns")
    return matrix @ demand


def compute_observed_usage(
    previous_quantity_on_hand: ArrayLike,
    previous_received_quantity: ArrayLike,
    current_quantity_on_hand: ArrayLike,
) -> FloatArray:
    """Compute ``y_t = (z_(t-1) + r_(t-1)) - z_t`` in canonical units."""

    previous = _as_float_array(previous_quantity_on_hand, "previous_quantity_on_hand")
    received = _as_float_array(previous_received_quantity, "previous_received_quantity")
    current = _as_float_array(current_quantity_on_hand, "current_quantity_on_hand")
    if previous.shape != received.shape or previous.shape != current.shape:
        raise ValueError("usage inputs must have identical shapes")
    return previous + received - current


def adjust_usage_for_logged_waste(
    observed_usage: ArrayLike, logged_waste: ArrayLike
) -> FloatArray:
    """Compute the modeled usage ``y_adj = y - logged_waste``."""

    usage = _as_float_array(observed_usage, "observed_usage")
    waste = _as_float_array(logged_waste, "logged_waste")
    if usage.shape != waste.shape:
        raise ValueError("observed_usage and logged_waste must have identical shapes")
    return usage - waste


def batch_linear_gaussian_update(
    prior_mean: ArrayLike,
    prior_covariance: ArrayLike,
    design_matrix: ArrayLike,
    observations: ArrayLike,
    observation_covariance: ArrayLike | float,
) -> GaussianVectorPosterior:
    """Batch posterior for ``y = H beta + epsilon``.

    ``observation_covariance`` may be a scalar variance, a diagonal variance
    vector, or a full covariance matrix spanning all observations.
    """

    mean = _as_vector(prior_mean, "prior_mean")
    covariance = _as_float_array(prior_covariance, "prior_covariance", ndim=2)
    design = _as_float_array(design_matrix, "design_matrix", ndim=2)
    observed = _as_vector(observations, "observations")
    if covariance.shape != (mean.size, mean.size):
        raise ValueError("prior_covariance shape must match prior_mean")
    if design.shape != (observed.size, mean.size):
        raise ValueError(
            f"design_matrix must have shape ({observed.size}, {mean.size})"
        )
    _validate_positive_definite(covariance, "prior_covariance")
    noise = _observation_covariance(
        observation_covariance, observed.size, "observation_covariance"
    )

    prior_precision = np.linalg.solve(covariance, np.eye(mean.size))
    noise_weighted_design = np.linalg.solve(noise, design)
    posterior_precision = prior_precision + design.T @ noise_weighted_design
    information = prior_precision @ mean + design.T @ np.linalg.solve(noise, observed)
    posterior_mean = np.linalg.solve(posterior_precision, information)
    posterior_covariance = np.linalg.solve(
        posterior_precision, np.eye(posterior_precision.shape[0])
    )
    return GaussianVectorPosterior(
        mean=posterior_mean,
        covariance=_symmetrize(posterior_covariance),
    )


def sequential_linear_gaussian_update(
    prior_mean: ArrayLike,
    prior_covariance: ArrayLike,
    design_vector: ArrayLike,
    observation: float,
    observation_variance: float,
) -> GaussianVectorPosterior:
    """One Kalman update for a scalar observation ``y = h @ beta + epsilon``."""

    mean = _as_vector(prior_mean, "prior_mean")
    covariance = _as_float_array(prior_covariance, "prior_covariance", ndim=2)
    design = _as_vector(design_vector, "design_vector")
    if covariance.shape != (mean.size, mean.size):
        raise ValueError("prior_covariance shape must match prior_mean")
    if design.shape != mean.shape:
        raise ValueError("design_vector shape must match prior_mean")
    _validate_positive_definite(covariance, "prior_covariance")
    if not np.isfinite(observation):
        raise ValueError("observation must be finite")
    if not np.isfinite(observation_variance) or observation_variance <= 0.0:
        raise ValueError("observation_variance must be positive and finite")

    prediction_variance = float(design @ covariance @ design + observation_variance)
    gain = covariance @ design / prediction_variance
    posterior_mean = mean + gain * (observation - float(design @ mean))

    # Joseph form is algebraically equivalent to P - K h P and more stable.
    identity_minus_gain = np.eye(mean.size) - np.outer(gain, design)
    posterior_covariance = (
        identity_minus_gain @ covariance @ identity_minus_gain.T
        + observation_variance * np.outer(gain, gain)
    )
    return GaussianVectorPosterior(
        mean=posterior_mean,
        covariance=_symmetrize(posterior_covariance),
    )


def batch_component_ingredient_update(
    prior_row_mean: ArrayLike,
    prior_active_covariance: ArrayLike,
    component_demands: ArrayLike,
    adjusted_ingredient_usage: ArrayLike,
    observation_covariance: ArrayLike | float,
    active_mask: ArrayLike,
) -> GaussianVectorPosterior:
    """Batch-update one ingredient row of ``A`` over multiple intervals.

    The returned mean has one entry per component.  The returned covariance is
    only for the active (non-structural-zero) entries, ordered as in
    ``np.flatnonzero(active_mask)``.
    """

    full_mean = _as_vector(prior_row_mean, "prior_row_mean")
    demands = _as_float_array(component_demands, "component_demands", ndim=2)
    mask = np.asarray(active_mask, dtype=np.bool_)
    if mask.ndim != 1 or mask.shape != full_mean.shape:
        raise ValueError("active_mask must have the same shape as prior_row_mean")
    if demands.shape[1] != full_mean.size:
        raise ValueError("component_demands columns must match prior_row_mean")
    if not np.any(mask):
        raise ValueError("at least one non-structural-zero coefficient is required")
    if np.any(full_mean[~mask] != 0.0):
        raise ValueError("structural-zero prior means must equal zero")

    active_result = batch_linear_gaussian_update(
        full_mean[mask],
        prior_active_covariance,
        demands[:, mask],
        adjusted_ingredient_usage,
        observation_covariance,
    )
    posterior_mean = full_mean.copy()
    posterior_mean[mask] = active_result.mean
    return GaussianVectorPosterior(posterior_mean, active_result.covariance)


def sequential_component_ingredient_update(
    prior_row_mean: ArrayLike,
    prior_active_covariance: ArrayLike,
    component_demand: ArrayLike,
    adjusted_ingredient_usage: float,
    observation_variance: float,
    active_mask: ArrayLike,
) -> GaussianVectorPosterior:
    """Sequentially update one ingredient row of ``A`` for one interval."""

    full_mean = _as_vector(prior_row_mean, "prior_row_mean")
    demand = _as_vector(component_demand, "component_demand")
    mask = np.asarray(active_mask, dtype=np.bool_)
    if demand.shape != full_mean.shape:
        raise ValueError("component_demand shape must match prior_row_mean")
    if mask.ndim != 1 or mask.shape != full_mean.shape:
        raise ValueError("active_mask must have the same shape as prior_row_mean")
    if not np.any(mask):
        raise ValueError("at least one non-structural-zero coefficient is required")
    if np.any(full_mean[~mask] != 0.0):
        raise ValueError("structural-zero prior means must equal zero")

    active_result = sequential_linear_gaussian_update(
        full_mean[mask],
        prior_active_covariance,
        demand[mask],
        adjusted_ingredient_usage,
        observation_variance,
    )
    posterior_mean = full_mean.copy()
    posterior_mean[mask] = active_result.mean
    return GaussianVectorPosterior(posterior_mean, active_result.covariance)


def compute_item_component_design_vector(
    component_ingredient_matrix: ArrayLike,
    item_sales: ArrayLike,
    component_index: int,
    item_index: int,
) -> FloatArray:
    """Compute ``h_kj = s_j * A[:, k]`` for a candidate ``B[k, j]`` update."""

    matrix = _as_float_array(
        component_ingredient_matrix, "component_ingredient_matrix", ndim=2
    )
    sales = _as_vector(item_sales, "item_sales")
    if not 0 <= component_index < matrix.shape[1]:
        raise IndexError("component_index is outside the component matrix")
    if not 0 <= item_index < sales.size:
        raise IndexError("item_index is outside item_sales")
    return float(sales[item_index]) * matrix[:, component_index]


def compute_item_component_residual(
    adjusted_ingredient_usage: ArrayLike,
    component_ingredient_matrix: ArrayLike,
    item_component_matrix: ArrayLike,
    item_sales: ArrayLike,
    component_modifications: ArrayLike,
    component_index: int,
    item_index: int,
) -> FloatArray:
    """Compute ``e_kj`` after removing every contribution except ``B[k, j]``."""

    usage = _as_vector(adjusted_ingredient_usage, "adjusted_ingredient_usage")
    a_matrix = _as_float_array(
        component_ingredient_matrix, "component_ingredient_matrix", ndim=2
    )
    b_matrix = _as_float_array(item_component_matrix, "item_component_matrix", ndim=2)
    sales = _as_vector(item_sales, "item_sales")
    modifications = _as_vector(component_modifications, "component_modifications")
    if a_matrix.shape[0] != usage.size:
        raise ValueError("adjusted usage length must equal the number of ingredients")
    if b_matrix.shape != (a_matrix.shape[1], sales.size):
        raise ValueError("B must have shape (number of components, number of items)")
    if modifications.shape != (a_matrix.shape[1],):
        raise ValueError("component_modifications must have one value per component")
    if not 0 <= component_index < b_matrix.shape[0]:
        raise IndexError("component_index is outside B")
    if not 0 <= item_index < b_matrix.shape[1]:
        raise IndexError("item_index is outside B")

    component_demand = b_matrix @ sales
    component_demand[component_index] -= (
        b_matrix[component_index, item_index] * sales[item_index]
    )
    return usage - a_matrix @ modifications - a_matrix @ component_demand


def batch_item_component_update(
    prior_mean: float,
    prior_variance: float,
    design_vectors: ArrayLike,
    residuals: ArrayLike,
    observation_covariances: ArrayLike | float,
) -> GaussianScalarPosterior:
    """Batch-update one scalar ``B[k, j]`` from vector observations.

    Each row of ``design_vectors`` and ``residuals`` is one inventory interval.
    Noise can be a common scalar variance, a common ingredient covariance matrix,
    or one covariance matrix per interval.
    """

    designs = _as_float_array(design_vectors, "design_vectors", ndim=2)
    errors = _as_float_array(residuals, "residuals", ndim=2)
    if designs.shape != errors.shape:
        raise ValueError("design_vectors and residuals must have identical shapes")
    if designs.shape[0] == 0 or designs.shape[1] == 0:
        raise ValueError("at least one non-empty interval is required")
    if not np.isfinite(prior_mean):
        raise ValueError("prior_mean must be finite")
    if not np.isfinite(prior_variance) or prior_variance <= 0.0:
        raise ValueError("prior_variance must be positive and finite")

    raw_noise = np.asarray(observation_covariances, dtype=np.float64)
    if raw_noise.ndim <= 2:
        common_noise = _observation_covariance(
            raw_noise, designs.shape[1], "observation_covariances"
        )
        noises = [common_noise] * designs.shape[0]
    elif raw_noise.ndim == 3 and raw_noise.shape == (
        designs.shape[0],
        designs.shape[1],
        designs.shape[1],
    ):
        noises = []
        for index, noise in enumerate(raw_noise):
            noises.append(
                _observation_covariance(
                    noise, designs.shape[1], f"observation_covariances[{index}]"
                )
            )
    else:
        raise ValueError(
            "observation_covariances must be common noise or one matrix per interval"
        )

    posterior_precision = 1.0 / prior_variance
    posterior_information = prior_mean / prior_variance
    for design, error, noise in zip(designs, errors, noises):
        weighted_design = np.linalg.solve(noise, design)
        posterior_precision += float(design @ weighted_design)
        posterior_information += float(design @ np.linalg.solve(noise, error))

    posterior_variance = 1.0 / posterior_precision
    return GaussianScalarPosterior(
        mean=posterior_variance * posterior_information,
        variance=posterior_variance,
    )


def sequential_item_component_update(
    prior_mean: float,
    prior_variance: float,
    design_vector: ArrayLike,
    residual: ArrayLike,
    observation_covariance: ArrayLike | float,
) -> GaussianScalarPosterior:
    """Sequential Kalman update for one scalar ``B[k, j]`` coefficient."""

    design = _as_vector(design_vector, "design_vector")
    error = _as_vector(residual, "residual")
    if design.shape != error.shape:
        raise ValueError("design_vector and residual must have identical shapes")
    if not np.isfinite(prior_mean):
        raise ValueError("prior_mean must be finite")
    if not np.isfinite(prior_variance) or prior_variance <= 0.0:
        raise ValueError("prior_variance must be positive and finite")
    noise = _observation_covariance(
        observation_covariance, design.size, "observation_covariance"
    )

    innovation_covariance = noise + prior_variance * np.outer(design, design)
    gain = prior_variance * np.linalg.solve(innovation_covariance, design)
    innovation = error - design * prior_mean
    posterior_mean = prior_mean + float(gain @ innovation)
    posterior_variance = prior_variance - float(gain @ design) * prior_variance
    # Roundoff can produce a tiny negative number for nearly perfect observations.
    posterior_variance = max(posterior_variance, np.finfo(np.float64).eps)
    return GaussianScalarPosterior(posterior_mean, posterior_variance)


def cosine_similarity(left: ArrayLike, right: ArrayLike) -> float:
    """Return cosine similarity, or ``0`` when either vector has zero norm."""

    left_vector = _as_vector(left, "left")
    right_vector = _as_vector(right, "right")
    if left_vector.shape != right_vector.shape:
        raise ValueError("cosine vectors must have identical shapes")
    denominator = float(np.linalg.norm(left_vector) * np.linalg.norm(right_vector))
    return 0.0 if denominator == 0.0 else float(left_vector @ right_vector) / denominator


def coefficient_of_variation(mean: ArrayLike, variance: ArrayLike) -> FloatArray:
    """Compute posterior standard deviation divided by absolute posterior mean."""

    means = _as_float_array(mean, "mean")
    variances = _as_float_array(variance, "variance")
    if means.shape != variances.shape:
        raise ValueError("mean and variance must have identical shapes")
    if np.any(variances < 0.0):
        raise ValueError("variance must be nonnegative")
    result = np.full(means.shape, np.inf, dtype=np.float64)
    np.divide(np.sqrt(variances), np.abs(means), out=result, where=means != 0.0)
    return result


def probability_absolute_shift_exceeds(
    posterior_mean: float,
    posterior_variance: float,
    original_mean: float,
    minimum_shift: float,
) -> float:
    """Compute ``P(|B - original_mean| > minimum_shift)`` for Gaussian ``B``."""

    values = (posterior_mean, posterior_variance, original_mean, minimum_shift)
    if not all(np.isfinite(value) for value in values):
        raise ValueError("shift-probability inputs must be finite")
    if posterior_variance < 0.0:
        raise ValueError("posterior_variance must be nonnegative")
    if minimum_shift < 0.0:
        raise ValueError("minimum_shift must be nonnegative")
    if posterior_variance == 0.0:
        return float(abs(posterior_mean - original_mean) > minimum_shift)

    standard_deviation = sqrt(posterior_variance)

    def normal_cdf(value: float) -> float:
        return 0.5 * (1.0 + erf(value / sqrt(2.0)))

    lower = (original_mean - minimum_shift - posterior_mean) / standard_deviation
    upper = (original_mean + minimum_shift - posterior_mean) / standard_deviation
    return min(1.0, max(0.0, normal_cdf(lower) + 1.0 - normal_cdf(upper)))


def mean_squared_prediction_error(actual: ArrayLike, predicted: ArrayLike) -> float:
    """Mean squared ingredient-depletion prediction error."""

    actual_values = _as_float_array(actual, "actual")
    predicted_values = _as_float_array(predicted, "predicted")
    if actual_values.shape != predicted_values.shape:
        raise ValueError("actual and predicted must have identical shapes")
    if actual_values.size == 0:
        raise ValueError("prediction arrays must not be empty")
    return float(np.mean(np.square(actual_values - predicted_values)))


def evaluate_item_component_update_gates(
    *,
    days_since_deployment: float,
    posterior_shift_probability: float,
    residual_alignment: float,
    item_sales: float,
    major_ingredient_coefficients_of_variation: ArrayLike,
    current_prediction_error: float,
    candidate_prediction_error: float,
    blocking_days: float = 21.0,
    probability_threshold: float = 0.9,
    cosine_threshold: float = 0.7,
    minimum_sales: float = 50.0,
    maximum_coefficient_of_variation: float = 0.15,
) -> BUpdateGateResult:
    """Evaluate the safety conditions specified for committing a live ``B`` update."""

    numeric_inputs = (
        days_since_deployment,
        posterior_shift_probability,
        residual_alignment,
        item_sales,
        current_prediction_error,
        candidate_prediction_error,
        blocking_days,
        probability_threshold,
        cosine_threshold,
        minimum_sales,
        maximum_coefficient_of_variation,
    )
    if not all(np.isfinite(value) for value in numeric_inputs):
        raise ValueError("gate inputs and thresholds must be finite")
    if not 0.0 <= posterior_shift_probability <= 1.0:
        raise ValueError("posterior_shift_probability must be between zero and one")
    if not 0.0 <= probability_threshold <= 1.0:
        raise ValueError("probability_threshold must be between zero and one")
    if current_prediction_error < 0.0 or candidate_prediction_error < 0.0:
        raise ValueError("prediction errors must be nonnegative")

    variations = _as_vector(
        major_ingredient_coefficients_of_variation,
        "major_ingredient_coefficients_of_variation",
    )
    component_certainty_passed = bool(
        variations.size > 0
        and np.all(variations < maximum_coefficient_of_variation)
    )
    return BUpdateGateResult(
        blocking_period_passed=days_since_deployment >= blocking_days,
        posterior_shift_passed=posterior_shift_probability > probability_threshold,
        cosine_alignment_passed=residual_alignment > cosine_threshold,
        sales_volume_passed=item_sales > minimum_sales,
        component_certainty_passed=component_certainty_passed,
        prediction_improved=candidate_prediction_error < current_prediction_error,
    )


def half_normal_mean(scale: float) -> float:
    """Mean of the documented wastage prior ``HalfNormal(scale)``."""

    if not np.isfinite(scale) or scale <= 0.0:
        raise ValueError("scale must be positive and finite")
    return scale * sqrt(2.0 / pi)


def half_normal_variance(scale: float) -> float:
    """Variance of the documented wastage prior ``HalfNormal(scale)``."""

    if not np.isfinite(scale) or scale <= 0.0:
        raise ValueError("scale must be positive and finite")
    return scale * scale * (1.0 - 2.0 / pi)


def half_normal_log_density(value: float, scale: float) -> float:
    """Log density of the wastage prior, returning ``-inf`` for negative waste."""

    if not np.isfinite(value):
        raise ValueError("value must be finite")
    if not np.isfinite(scale) or scale <= 0.0:
        raise ValueError("scale must be positive and finite")
    if value < 0.0:
        return -np.inf
    return log(sqrt(2.0 / pi) / scale) - (value * value) / (2.0 * scale * scale)
