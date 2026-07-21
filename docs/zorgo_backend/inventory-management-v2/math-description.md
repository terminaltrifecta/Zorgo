# Algorithm Description

For each location, we have 2 matrices $A, B$, each with dimension around 100 (almost certainly not more than 300). Here, $B$ maps items to components and $A$ maps components to ingredients.

Let $s^t \in \RR^J, m^t \in \RR^K$ represent sales of the location's $J$ items and the component modifications using the location's $K$ components respectively, during the time interval $Q_t \equiv [t-1, t]$. Then the predicted component demand is $c^t \equiv B^ts^t + m^t$, and the predicted ingredient depletion is $\hat i^t = A^tc^t$. In particular, we model ingredient usage as $y^t = A^tc^t + w^t + \epsilon^t$, where $w^t$ is wastage (staff meals, one-off events, spoilage, etc.) and $\epsilon^t$ is the inventory management noise. We model $\epsilon^t$ only through the observation-noise covariance used in the likelihood. Note that $s, m, c, i, y$ are all vectors with length equal to the number of items, components, or ingredients.

We have access to two tables orders and `inventory_observations` with specific timestamps. An auxiliary program will determine, based on timestamps, the amount of ingredient $i$ received at time $t$ and the amount of ingredient $i$ that was present before that delivery (we intend for these two observations to happen directly one after another; the UX will support this by asking for supplier order inputs and inventory at the same time) --- these two values are $r_i^t$ and $z_i^t$ respectively. We then compute the actual usage of ingredient $i$ during interval $Q_t$ as

$$y_i^t \equiv (z_i^{t-1}+r_i^{t-1}) - z_i^t.$$

If there were recorded wastage events $w_{i, t}^{\mathrm{logged}}$, then we adjust $y_i^t$ by

$$y_{i, \mathrm{adj}}^t \equiv y_i^t - w_{i,t}^{\mathrm{logged}}.$$

This adjusted value is the quantity used in the update rules below.

## Main update path

Prior to updating item-component and component-ingredient relations, we have the two matrices $A_t, B_t$, where

$$[A^t]_{ik} \sim \mathcal N([\mu_A^t]_{ik}, [\Sigma_A^t]_*{ik})$$* 

$$[B^t]_{kj} \sim \mathcal N([\mu^t_B]_{kj}, [\Sigma^t_B]_{kj})$$

`At` $t=0$, these relationships comes from item_components and component_ingredients. For all pairs not represented in these two tables, we set $\mu, \Sigma = 0$ to keep those relationships at $0$. Since item_components and component_ingredients tell us with certainty which relationships are structural zeros, all updates below are restricted to non-structural-zero entries only. Structural-zero entries are omitted from covariance inversions and are never updated.

For each ingredient $i$, let

$$\mathcal K_i \equiv {k : A_{ik} \not\equiv 0}.$$

We define the vector

$$\beta_i^t = \begin{bmatrix}

```
A_{ik_1}^t \\ A_{ik_2}^t \\ \vdots \\ A_{ik_{|\mathcal K_i|}}^t
```

\end{bmatrix}, \qquad k_1,\ldots,k_{|\mathcal K_i|} \in \mathcal K_i.$$
Let $c_{\mathcal K_i}^t$ be $c^t$ restricted to the same component indices. Then,

$$y_{i,\mathrm{adj}}^t = (c_{\mathcal K_i}^t)^T \beta_i^t + \epsilon_i^t$$

with likelihood

$$y_{i,\mathrm{adj}}^t | \beta_i^t \sim \mathcal N((c_{\mathcal K_i}^t)^T\beta_i^t, \sigma_{i,t}^2)$$
and prior

$$\beta_i^t \sim \mathcal N(\mu_i^{t-1}, \Sigma_i^{t-1}).$$

We compute the posteriors

$$\Sigma_i^t = \left( [\Sigma_i^{t-1}]^{-1} + \frac{1}{\sigma_{i,t}^2} c_{\mathcal K_i}^t(c_{\mathcal K_i}^t)^T\right)^{-1}$$

and

$$\mu_i^t = \Sigma_i^t \left([\Sigma_i^{t-1}]^{-1}\mu_i^{t-1} + \frac{1}{\sigma_{i,t}^2} c_{\mathcal K_i}^t y_{i,\mathrm{adj}}^t\right).$$

## Additional Update Path

We can also perform updates after every inventory observation. Using quantities defined similarly to above, we compute the prediction uncertainty

$$S_i^t \equiv (c_{\mathcal K_i}^t)^T \Sigma_i^{t-1} c_{\mathcal K_i}^t +\sigma_{i,t}^2$$

and Kalman gain

$$K_i^t = \Sigma_i^{t-1} c_{\mathcal K_i}^t (S_i^t)^{-1}.$$

Then, with

$$\hat y_i^t \equiv (c_{\mathcal K_i}^t)^T\mu_i^{t-1},$$

we update the priors to the posteriors via

$$\mu_i^t = \mu_i^{t-1} + K_i^t(y_{i,\mathrm{adj}}^t - \hat y_i^t)$$

and

$$\Sigma_i^t = \Sigma_i^{t-1} - K_i^t(c_{\mathcal K_i}^t)^T \Sigma_i^{t-1}.$$

## Waste modeling

We cannot freely model waste $w_i^t$, as otherwise the model will simply assume everything is waste. Instead, we model $w_i^t \sim \mathrm{HalfNormal}(\tau_i)$.

## Updating the item_component relationship

This is riskier since we don't have a ``component inventory"; however, we can still update this well. In particular, we define the residual

$$r^t \equiv y_{\mathrm{adj}}^t - A^t c^t$$

and compute the alignment score between the residual and $s_j^tA_{\bullet k}^t$ via

$$\cos(r^t, A_{\bullet k}^t ) \equiv \frac{(r^t)^T A_{\bullet k}^t}{|r^t| |A_{\bullet k}^t |}.$$
We update live item components via the update only when

$$\mathbb P\left(|B_{kj} - [\mu_{B}^{0}]*{kj}| > \\delta*{min} \mid \mathcal D_t \right) > \eta,$$
where $\eta$ should be set to $0.9$ or $0.95$, and when certain other conditions are satisfied: in particular, the cosine similarity formula from above is $> 0.7$, we have more than 50 sales for item $j$, and $A_{\bullet k}$ has coefficient of variation less than $15%$ for its major ingredient entries, and the update --- when tested on sales during the interval $Q_t$ improves ingredient depletion prediction. Block updates to $B$ for the first 21 days of deployment.

### Bayesian update rule for $B$

For each component coefficient $B_{kj} \not\equiv 0$ (i.e. not structurally zero), compute

$$y_*^t \equiv y_{\mathrm{adj}}^t - A^t m^t$$

and then compute

$$e_{kj}^t \equiv y_*^t - A^tB_{-kj}^t s^t = s_j^t A_{\bullet k}^t B_{kj}^t + \epsilon^t.$$

Finally, define $h_{kj}^t \equiv s_j^t A_{\bullet k}^t$ and $e_{kj}^t = h_{kj}^t B^t_{kj} + \epsilon^t$. Here, the prior and likelihood are

$$B_{kj} \sim \mathcal N(\mu_{kj}^t, (\sigma_{kj}^t)^2)$$

and

$$e_{kj}^t | B_{kj} \sim \mathcal N(h_{kj}^t B^t_{kj}, R^t).$$
Then the posterior mean and variance are

$$\frac{1}{(\sigma_{kj}^{t+1})^2} = \frac{1}{(\sigma_{kj}^t)^2} + \sum_{\tau} (h_{kj}^{\tau})^T (R^{\tau})^{-1}h_{kj}^{\tau}$$

and

$$\mu_{kj}^{t+1} = (\sigma_{kj}^{t+1})^2 \left(\frac{\mu_{kj}^t}{(\sigma_{kj}^t)^2} + \sum_{\tau}  (h_{kj}^{\tau})^T (R^{\tau})^{-1}e_{kj}^{\tau}\right).$$

### Sequential updates for B

Now use the definitions

$$S_{kj}^t \equiv h_{kj}^t (\sigma_{kj}^t)^2 (h_{kj}^t)^T +R^t \textrm{ and } K_{kj}^t = (\sigma_{kj}^t)^2 (h_{kj}^t)^T (S_{kj}^t)^{-1}$$

and use the same update rules as $A$ for mean and variance. With

$$\hat e_{kj}^t \equiv h_{kj}^t\mu_{kj}^t,$$

we have

$$\mu_{kj}^{t+1} = \mu_{kj}^t + K_{kj}^t(e_{kj}^t - \hat e_{kj}^t)$$

and

$$(\sigma_{kj}^{t+1})^2 = (\sigma_{kj}^t)^2 - K_{kj}^t h_{kj}^t(\sigma_{kj}^t)^2.$$

## When to perform each of the two above updates.

Notice above that we actually have two ways to write the same linear-Gaussian update: a batch Bayesian update and a sequential Kalman gain update. These are not two different statistical methods. They are equivalent ways of computing the posterior when the likelihood and prior are Gaussian and the observation model is linear.

In production, we should use the sequential update after each new inventory observation, since it updates the current posterior without rebuilding from scratch. The batch update should be used for backfills, audits, recomputing posteriors from historical data, or rerunning the model after correcting historical inventory observations, receipts, or wastage events. The same inventory interval should not be used in both the batch and sequential update, or the system will double-count evidence.

Operationally, every inventory interval $Q_t$ should have an update status. For ordinary deployment, update $A$ after each usable inventory observation. Evaluate candidate updates to $B$ only after the 21-day blocking period and only when the gates above are satisfied. Structural-zero entries in both $A$ and $B$ are never updated.

Persist the complete posterior covariance $\Sigma_i^t$ for every location and active ingredient row, not only its diagonal variances. Even when $\Sigma_i^{t-1}$ is diagonal, a joint update generally creates off-diagonal covariance between active component coefficients. Those entries affect the next Kalman gain and are required to preserve exact equivalence between sequential updates and batch recomputation. The per-relationship posterior variances in `live_component_ingredients` may cache the diagonal for convenient reads, but the persisted full covariance is the source of truth and must be updated atomically with the posterior means. This additional matrix persistence is not required for the current scalar-by-scalar updates to $B$.
