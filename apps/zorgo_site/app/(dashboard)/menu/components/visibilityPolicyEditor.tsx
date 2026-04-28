"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import {
  Button,
  Input,
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "@headlessui/react";
import { ChevronDown, Link2, Plus, Trash2, Waypoints } from "lucide-react";
import {
  VisibilityConditionDocument,
  VisibilityConditionError,
  VisibilityEffect,
  VisibilityConditionGroup,
  VisibilityConditionGroupAssignment,
  VisibilityConditionGroupNode,
  VisibilityConditionNode,
  VisibilityDayCode,
  VisibilityPlatform,
  VisibilityRuleNode,
  buildVisibilityEvaluationContext,
  createVisibilityAlwaysNode,
  createVisibilityConditionDocument,
  createVisibilityGroupNode,
  createVisibilityNeverNode,
  createVisibilityRuleNode,
  evaluateVisibilityCondition,
  getDayOperatorOptions,
  getPlatformOperatorOptions,
  getTimeOperatorOptions,
  getVisibilityDayOptions,
  getVisibilityPlatformOptions,
  getVisibilityRuleVariableOptions,
  summarizeVisibilityCondition,
  validateVisibilityConditionDocument,
} from "@zorgo";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";

type DraftState = {
  groupId: number;
  name: string;
  platform: VisibilityPlatform;
  condition: VisibilityConditionDocument;
  original: VisibilityConditionGroup;
  status: "idle" | "saving" | "saved" | "error";
  message: string | null;
};

type TargetKind = "category" | "base_item" | "item";

interface VisibilityPolicyEditorProps {
  itemId?: number;
  baseItemId?: number;
  categoryId?: number;
  targetName: string;
}

const platformOptions = getVisibilityPlatformOptions();
const dayOptions = getVisibilityDayOptions();

export function VisibilityPolicyEditor({
  itemId,
  baseItemId,
  categoryId,
  targetName,
}: VisibilityPolicyEditorProps) {
  const [loading, setLoading] = useState(false);
  const [libraryGroups, setLibraryGroups] = useState<
    VisibilityConditionGroup[]
  >([]);
  const [directAssignments, setDirectAssignments] = useState<
    VisibilityConditionGroupAssignment[]
  >([]);
  const [inheritedAssignments, setInheritedAssignments] = useState<{
    category: VisibilityConditionGroupAssignment[];
    base_item: VisibilityConditionGroupAssignment[];
  }>({
    category: [],
    base_item: [],
  });
  const [drafts, setDrafts] = useState<Record<number, DraftState>>({});
  const [showAttachLibrary, setShowAttachLibrary] = useState(false);

  const directTarget = useMemo<{
    kind: TargetKind;
    value: number;
  } | null>(() => {
    if (itemId != null) return { kind: "item", value: itemId };
    if (baseItemId != null) return { kind: "base_item", value: baseItemId };
    if (categoryId != null) return { kind: "category", value: categoryId };
    return null;
  }, [itemId, baseItemId, categoryId]);

  const isPersistedTarget = directTarget != null;

  useEffect(() => {
    if (!isPersistedTarget) {
      setDirectAssignments([]);
      setInheritedAssignments({ category: [], base_item: [] });
      setLibraryGroups([]);
      setDrafts({});
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);

      const [groups, direct, inheritedBase, inheritedCategory] =
        await Promise.all([
          MenuManagementStore.getState().listVisibilityConditionGroups(),
          MenuManagementStore.getState().listVisibilityAssignments(
            buildTargetFilter(directTarget),
          ),
          directTarget.kind === "item" && baseItemId != null
            ? MenuManagementStore.getState().listVisibilityAssignments({
                base_item_id: baseItemId,
              })
            : Promise.resolve([]),
          (directTarget.kind === "item" || directTarget.kind === "base_item") &&
          categoryId != null
            ? MenuManagementStore.getState().listVisibilityAssignments({
                category_id: categoryId,
              })
            : Promise.resolve([]),
        ]);

      if (cancelled) return;

      setLibraryGroups(groups);
      setDirectAssignments(direct);
      setInheritedAssignments({
        base_item: inheritedBase,
        category: inheritedCategory,
      });
      setDrafts((current) => {
        const next = { ...current };
        direct.forEach((assignment) => {
          const group = assignment.visibility_condition_groups;
          if (!group) return;
          const existingDraft = next[group.id];
          next[group.id] = existingDraft
            ? {
                ...existingDraft,
                original: group,
              }
            : createDraft(group);
        });
        return next;
      });
      setLoading(false);
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [isPersistedTarget, directTarget, baseItemId, categoryId]);

  const assignedGroupIds = useMemo(
    () =>
      new Set(
        directAssignments.map(
          (assignment) => assignment.visibility_condition_group_id,
        ),
      ),
    [directAssignments],
  );

  const attachableGroups = useMemo(
    () => libraryGroups.filter((group) => !assignedGroupIds.has(group.id)),
    [libraryGroups, assignedGroupIds],
  );

  const updateDraft = (
    groupId: number,
    updater: (draft: DraftState) => DraftState,
  ) => {
    setDrafts((current) => {
      const draft = current[groupId];
      if (!draft) return current;

      return {
        ...current,
        [groupId]: updater(draft),
      };
    });
  };

  const refreshGroup = (savedGroup: VisibilityConditionGroup) => {
    setLibraryGroups((current) =>
      current.map((group) => (group.id === savedGroup.id ? savedGroup : group)),
    );
    setDirectAssignments((current) =>
      current.map((assignment) =>
        assignment.visibility_condition_group_id === savedGroup.id
          ? { ...assignment, visibility_condition_groups: savedGroup }
          : assignment,
      ),
    );
    setInheritedAssignments((current) => ({
      category: current.category.map((assignment) =>
        assignment.visibility_condition_group_id === savedGroup.id
          ? { ...assignment, visibility_condition_groups: savedGroup }
          : assignment,
      ),
      base_item: current.base_item.map((assignment) =>
        assignment.visibility_condition_group_id === savedGroup.id
          ? { ...assignment, visibility_condition_groups: savedGroup }
          : assignment,
      ),
    }));
  };

  const handleCreateGroup = async () => {
    if (!directTarget) return;

    const condition = createVisibilityConditionDocument();
    condition.root.children = [createVisibilityRuleNode("dayOfWeek")];
    const name = createNextGroupName(
      libraryGroups.map((group) => group.name),
      `${targetName} Visibility`,
    );
    const created =
      await MenuManagementStore.getState().createVisibilityConditionGroup({
        name,
        platform: "website",
        condition,
      });

    if (!created) return;

    const assignment =
      await MenuManagementStore.getState().attachVisibilityConditionGroup(
        created.id,
        "exclude",
        directTarget.kind === "item" ? directTarget.value : undefined,
        directTarget.kind === "base_item" ? directTarget.value : undefined,
        directTarget.kind === "category" ? directTarget.value : undefined,
      );

    setLibraryGroups((current) => [...current, created].sort(sortGroupsByName));
    setDrafts((current) => ({
      ...current,
      [created.id]: createDraft(created),
    }));

    if (assignment) {
      setDirectAssignments((current) => [...current, assignment]);
    }
  };

  const handleAttachGroup = async (groupId: number) => {
    if (!directTarget) return;

    const assignment =
      await MenuManagementStore.getState().attachVisibilityConditionGroup(
        groupId,
        "exclude",
        directTarget.kind === "item" ? directTarget.value : undefined,
        directTarget.kind === "base_item" ? directTarget.value : undefined,
        directTarget.kind === "category" ? directTarget.value : undefined,
      );

    if (!assignment) return;

    setDirectAssignments((current) => [...current, assignment]);
    setShowAttachLibrary(false);
  };

  const handleDetachAssignment = async (assignmentId: number) => {
    await MenuManagementStore.getState().detachVisibilityConditionGroup(
      assignmentId,
    );
    setDirectAssignments((current) =>
      current.filter((assignment) => assignment.id !== assignmentId),
    );
  };

  const handleSaveDraft = async (groupId: number) => {
    const draft = drafts[groupId];
    if (!draft) return;

    try {
      validateVisibilityConditionDocument(draft.condition);
    } catch (error) {
      updateDraft(groupId, (current) => ({
        ...current,
        status: "error",
        message:
          error instanceof VisibilityConditionError
            ? error.message
            : "This condition group is invalid.",
      }));
      return;
    }

    updateDraft(groupId, (current) => ({
      ...current,
      status: "saving",
      message: "Saving group…",
    }));

    const saved =
      await MenuManagementStore.getState().updateVisibilityConditionGroup(
        groupId,
        {
          name: draft.name,
          platform: draft.platform,
          condition: draft.condition,
          display_label: summarizeVisibilityCondition(draft.condition),
        },
      );

    if (!saved) {
      updateDraft(groupId, (current) => ({
        ...current,
        status: "error",
        message: "Save failed.",
      }));
      return;
    }

    refreshGroup(saved);
    updateDraft(groupId, () => ({
      ...createDraft(saved),
      status: "saved",
      message: "Saved.",
    }));
  };

  return (
    <section className="grid gap-5">
      <div className="grid gap-2">
        <div className="font-bold text-xl">Visibility Condition Groups</div>
        <div className="text-white/60">
          Reuse named groups like{" "}
          <span className="text-white">Liquor Visibility</span> and attach them
          to {targetName}.
        </div>
      </div>

      {!isPersistedTarget && (
        <div className="rounded-2xl border border-white/10 bg-lighterBg/60 p-4 text-sm text-white/65">
          Save this target first. Visibility groups are reusable records with
          separate assignments.
        </div>
      )}

      {isPersistedTarget && loading && (
        <div className="rounded-2xl border border-white/10 bg-lighterBg/60 p-4 text-sm text-white/65">
          Loading visibility groups…
        </div>
      )}

      {isPersistedTarget && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              onClick={handleCreateGroup}
              className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-primaryBg"
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Create Group
              </span>
            </Button>

            <Button
              onClick={() => setShowAttachLibrary((current) => !current)}
              className="rounded-full border border-white/15 px-5 py-3 text-sm font-semibold text-white/85 transition-colors hover:bg-white/5"
            >
              <span className="inline-flex items-center gap-2">
                <Link2 className="h-4 w-4" />
                Attach Existing
              </span>
            </Button>
          </div>

          {showAttachLibrary && (
            <div className="grid gap-3 rounded-[1.75rem] border border-white/10 bg-darkerBg/55 p-5">
              <div className="text-sm font-semibold text-white/85">Library</div>
              {attachableGroups.length === 0 ? (
                <div className="text-sm text-white/55">
                  Every existing group is already attached here.
                </div>
              ) : (
                attachableGroups.map((group) => (
                  <div
                    key={group.id}
                    className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-lighterBg/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="grid gap-1">
                      <div className="font-semibold text-white">
                        {group.name}
                      </div>
                      <div className="text-sm text-white/55">
                        {labelForPlatform(group.platform)} ·{" "}
                        {summarizeVisibilityCondition(group.condition)}
                      </div>
                    </div>
                    <Button
                      onClick={() => handleAttachGroup(group.id)}
                      className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-primaryBg"
                    >
                      Attach
                    </Button>
                  </div>
                ))
              )}
            </div>
          )}

          <AssignmentSection
            title="Direct Groups"
            emptyText="No direct visibility groups are attached yet."
            assignments={directAssignments}
            renderAssignment={(assignment) => {
              const group = assignment.visibility_condition_groups;
              if (!group) return null;
              const draft = drafts[group.id] ?? createDraft(group);
              return (
                <EditableGroupCard
                  key={assignment.id}
                  draft={draft}
                  effect={assignment.effect}
                  onChange={(nextDraft) =>
                    setDrafts((current) => ({
                      ...current,
                      [group.id]: nextDraft,
                    }))
                  }
                  onDetach={() => handleDetachAssignment(assignment.id)}
                  onSave={() => handleSaveDraft(group.id)}
                />
              );
            }}
          />

          {directTarget?.kind === "base_item" ||
          directTarget?.kind === "item" ? (
            <AssignmentSection
              title="Inherited From Category"
              emptyText="No category visibility groups are inherited."
              assignments={inheritedAssignments.category}
              renderAssignment={(assignment) => (
                <InheritedGroupCard
                  key={assignment.id}
                  assignment={assignment}
                  sourceLabel="Category"
                />
              )}
            />
          ) : null}

          {directTarget?.kind === "item" ? (
            <AssignmentSection
              title="Inherited From Base Item"
              emptyText="No base-item visibility groups are inherited."
              assignments={inheritedAssignments.base_item}
              renderAssignment={(assignment) => (
                <InheritedGroupCard
                  key={assignment.id}
                  assignment={assignment}
                  sourceLabel="Base Item"
                />
              )}
            />
          ) : null}
        </>
      )}
    </section>
  );
}

function EditableGroupCard({
  draft,
  effect,
  onChange,
  onSave,
  onDetach,
}: {
  draft: DraftState;
  effect: VisibilityEffect;
  onChange: (draft: DraftState) => void;
  onSave: () => void;
  onDetach: () => void;
}) {
  const validation = useMemo(() => {
    try {
      validateVisibilityConditionDocument(draft.condition);
      const isActive = evaluateVisibilityCondition(
        draft.condition,
        buildVisibilityEvaluationContext({ platform: draft.platform }),
      );
      return {
        error: null,
        isActive,
        summary: summarizeVisibilityCondition(draft.condition),
      };
    } catch (error) {
      return {
        error:
          error instanceof VisibilityConditionError
            ? error.message
            : "This condition group is invalid.",
        isActive: null as boolean | null,
        summary: null as string | null,
      };
    }
  }, [draft.condition, draft.platform]);

  const isDirty =
    draft.name !== draft.original.name ||
    draft.platform !== draft.original.platform ||
    JSON.stringify(draft.condition) !==
      JSON.stringify(draft.original.condition);

  return (
    <div className="grid gap-4 rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))] p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="grid flex-1 gap-3">
          <Input
            value={draft.name}
            onChange={(event) =>
              onChange({
                ...draft,
                name: event.target.value,
                status: "idle",
                message: null,
              })
            }
            placeholder="Group name"
            className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
          />

          <InlineListbox
            value={draft.platform}
            options={platformOptions}
            onChange={(platform) =>
              onChange({
                ...draft,
                platform,
                status: "idle",
                message: null,
              })
            }
          />
        </div>

        <Button
          onClick={onDetach}
          className="rounded-full border border-red-400/25 px-4 py-3 text-sm font-semibold text-red-200 hover:bg-red-500/10"
        >
          <span className="inline-flex items-center gap-2">
            <Trash2 className="h-4 w-4" />
            Detach
          </span>
        </Button>
      </div>

      <VisibilityConditionBuilder
        condition={draft.condition}
        onChange={(condition) =>
          onChange({
            ...draft,
            condition,
            status: "idle",
            message: null,
          })
        }
      />

      <div className="grid gap-2 text-sm">
        {validation.error ? (
          <div className="text-[#ffb2b2]">{validation.error}</div>
        ) : (
          <>
            <div className="text-white/60">{validation.summary}</div>
            <div className="text-[#b8f7cf]">
              {describeAssignmentPreview(effect, validation.isActive)}
            </div>
          </>
        )}

        {draft.message ? (
          <div className="text-white/55">{draft.message}</div>
        ) : isDirty ? (
          <div className="text-white/45">Unsaved changes.</div>
        ) : null}
      </div>

      <div className="flex justify-end">
        <Button
          onClick={onSave}
          disabled={
            !isDirty || Boolean(validation.error) || draft.status === "saving"
          }
          className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-primaryBg disabled:cursor-not-allowed disabled:opacity-40"
        >
          Save Group
        </Button>
      </div>
    </div>
  );
}

function InheritedGroupCard({
  assignment,
  sourceLabel,
}: {
  assignment: VisibilityConditionGroupAssignment;
  sourceLabel: string;
}) {
  const group = assignment.visibility_condition_groups;
  if (!group) return null;

  return (
    <div className="grid gap-2 rounded-2xl border border-white/10 bg-lighterBg/30 p-4">
      <div className="flex items-center gap-2 text-sm uppercase tracking-[0.16em] text-white/45">
        <Waypoints className="h-4 w-4" />
        {sourceLabel}
      </div>
      <div className="font-semibold text-white">{group.name}</div>
      <div className="text-sm text-white/55">
        {labelForPlatform(group.platform)} ·{" "}
        {summarizeVisibilityCondition(group.condition)}
      </div>
    </div>
  );
}

function VisibilityConditionBuilder({
  condition,
  onChange,
}: {
  condition: VisibilityConditionDocument;
  onChange: (condition: VisibilityConditionDocument) => void;
}) {
  return (
    <ConditionGroupNodeEditor
      node={condition.root}
      onChange={(root) =>
        onChange({
          ...condition,
          root,
        })
      }
      isRoot
    />
  );
}

function ConditionGroupNodeEditor({
  node,
  onChange,
  onRemove,
  isRoot = false,
}: {
  node: VisibilityConditionGroupNode;
  onChange: (node: VisibilityConditionGroupNode) => void;
  onRemove?: () => void;
  isRoot?: boolean;
}) {
  return (
    <div className="grid gap-4 rounded-2xl border border-white/10 bg-darkerBg/45 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="grid flex-1 gap-3">
          {!isRoot ? (
            <Input
              value={node.name ?? ""}
              onChange={(event) =>
                onChange({
                  ...node,
                  name: event.target.value,
                })
              }
              placeholder="Subgroup name"
              className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/35 outline-none focus:border-faintWhite transition-colors"
            />
          ) : null}

          <InlineListbox
            value={node.operator}
            options={[
              { value: "and", label: "All of these must pass" },
              { value: "or", label: "Any of these may pass" },
            ]}
            onChange={(operator) =>
              onChange({
                ...node,
                operator,
              })
            }
          />
        </div>

        {!isRoot && onRemove ? (
          <Button
            onClick={onRemove}
            className="rounded-full border border-red-400/25 px-4 py-3 text-sm font-semibold text-red-200 hover:bg-red-500/10"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3">
        {node.children.map((child) => (
          <ConditionNodeEditor
            key={child.id}
            node={child}
            onChange={(nextChild) =>
              onChange({
                ...node,
                children: node.children.map((current) =>
                  current.id === nextChild.id ? nextChild : current,
                ),
              })
            }
            onRemove={() =>
              onChange({
                ...node,
                children: node.children.filter(
                  (current) => current.id !== child.id,
                ),
              })
            }
          />
        ))}

        {node.children.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 p-4 text-sm text-white/45">
            This group has no nodes yet.
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() =>
            onChange({
              ...node,
              children: [
                ...node.children,
                createVisibilityRuleNode("dayOfWeek"),
              ],
            })
          }
          className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-primaryBg"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Rule
          </span>
        </Button>
        <Button
          onClick={() =>
            onChange({
              ...node,
              children: [...node.children, createVisibilityGroupNode()],
            })
          }
          className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/85 hover:bg-white/5"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Group
          </span>
        </Button>
        <Button
          onClick={() =>
            onChange({
              ...node,
              children: [...node.children, createVisibilityAlwaysNode()],
            })
          }
          className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/85 hover:bg-white/5"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Always
          </span>
        </Button>
        <Button
          onClick={() =>
            onChange({
              ...node,
              children: [...node.children, createVisibilityNeverNode()],
            })
          }
          className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/85 hover:bg-white/5"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Never
          </span>
        </Button>
      </div>
    </div>
  );
}

function ConditionNodeEditor({
  node,
  onChange,
  onRemove,
}: {
  node: VisibilityConditionNode;
  onChange: (node: VisibilityConditionNode) => void;
  onRemove: () => void;
}) {
  if (node.type === "group") {
    return (
      <ConditionGroupNodeEditor
        node={node}
        onChange={onChange}
        onRemove={onRemove}
      />
    );
  }

  if (node.type === "constant") {
    return (
      <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-lighterBg/40 p-4">
        <div className="font-semibold text-white">
          {node.keyword === "always" ? "Always" : "Never show"}
        </div>
        <Button
          onClick={onRemove}
          className="rounded-full border border-red-400/25 px-4 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/10"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return <RuleNodeEditor node={node} onChange={onChange} onRemove={onRemove} />;
}

function RuleNodeEditor({
  node,
  onChange,
  onRemove,
}: {
  node: VisibilityRuleNode;
  onChange: (node: VisibilityConditionNode) => void;
  onRemove: () => void;
}) {
  const variableOptions = getVisibilityRuleVariableOptions();

  return (
    <div className="grid gap-4 rounded-2xl border border-white/10 bg-lighterBg/35 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="grid flex-1 gap-3">
          <InlineListbox
            value={node.variable}
            options={variableOptions}
            onChange={(value) => {
              if (value === "always") {
                onChange(createVisibilityAlwaysNode());
                return;
              }
              if (value === "never") {
                onChange(createVisibilityNeverNode());
                return;
              }

              onChange(createVisibilityRuleNode(value));
            }}
          />

          {node.variable === "dayOfWeek" ? (
            <Fragment>
              <InlineListbox
                value={node.operator}
                options={getDayOperatorOptions()}
                onChange={(operator) =>
                  onChange({
                    ...node,
                    operator,
                  })
                }
              />
              <PillMultiSelect<VisibilityDayCode>
                options={dayOptions}
                selected={node.value}
                onToggle={(value) => {
                  const nextValues = node.value.includes(value)
                    ? node.value.filter((current) => current !== value)
                    : [...node.value, value];

                  onChange({
                    ...node,
                    value: nextValues.length > 0 ? nextValues : [value],
                  });
                }}
              />
            </Fragment>
          ) : null}

          {node.variable === "currentTime" ? (
            <Fragment>
              <InlineListbox
                value={node.operator}
                options={getTimeOperatorOptions()}
                onChange={(operator) =>
                  onChange({
                    ...node,
                    operator,
                    value:
                      operator === "between"
                        ? { start: "09:00", end: "17:00" }
                        : typeof node.value === "string"
                          ? node.value
                          : node.value.start,
                  })
                }
              />
              {node.operator === "between" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <TimeInput
                    value={(node.value as { start: string; end: string }).start}
                    onChange={(start) =>
                      onChange({
                        ...node,
                        value: {
                          ...(node.value as { start: string; end: string }),
                          start,
                        },
                      })
                    }
                  />
                  <TimeInput
                    value={(node.value as { start: string; end: string }).end}
                    onChange={(end) =>
                      onChange({
                        ...node,
                        value: {
                          ...(node.value as { start: string; end: string }),
                          end,
                        },
                      })
                    }
                  />
                </div>
              ) : (
                <TimeInput
                  value={node.value as string}
                  onChange={(value) =>
                    onChange({
                      ...node,
                      value,
                    })
                  }
                />
              )}
            </Fragment>
          ) : null}

          {node.variable === "platform" ? (
            <Fragment>
              <InlineListbox
                value={node.operator}
                options={getPlatformOperatorOptions()}
                onChange={(operator) =>
                  onChange({
                    ...node,
                    operator,
                    value:
                      operator === "is_any_of"
                        ? Array.isArray(node.value)
                          ? node.value
                          : [node.value]
                        : Array.isArray(node.value)
                          ? (node.value[0] ?? "website")
                          : node.value,
                  })
                }
              />
              {node.operator === "is_any_of" ? (
                <PillMultiSelect<VisibilityPlatform>
                  options={platformOptions}
                  selected={
                    Array.isArray(node.value) ? node.value : [node.value]
                  }
                  onToggle={(value) => {
                    const values = Array.isArray(node.value)
                      ? node.value
                      : [node.value];
                    const nextValues = values.includes(value)
                      ? values.filter((current) => current !== value)
                      : [...values, value];

                    onChange({
                      ...node,
                      value: nextValues.length > 0 ? nextValues : [value],
                    });
                  }}
                />
              ) : (
                <InlineListbox
                  value={
                    Array.isArray(node.value)
                      ? (node.value[0] ?? "website")
                      : node.value
                  }
                  options={platformOptions}
                  onChange={(value) =>
                    onChange({
                      ...node,
                      value: value as VisibilityPlatform,
                    })
                  }
                />
              )}
            </Fragment>
          ) : null}
        </div>

        <Button
          onClick={onRemove}
          className="rounded-full border border-red-400/25 px-4 py-3 text-sm font-semibold text-red-200 hover:bg-red-500/10"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function AssignmentSection({
  title,
  emptyText,
  assignments,
  renderAssignment,
}: {
  title: string;
  emptyText: string;
  assignments: VisibilityConditionGroupAssignment[];
  renderAssignment: (
    assignment: VisibilityConditionGroupAssignment,
  ) => React.ReactNode;
}) {
  return (
    <div className="grid gap-4">
      <div className="font-bold text-xl">{title}</div>
      {assignments.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-lighterBg/25 p-4 text-sm text-white/55">
          {emptyText}
        </div>
      ) : (
        assignments.map((assignment) => renderAssignment(assignment))
      )}
    </div>
  );
}

function InlineListbox<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <Listbox value={value} onChange={onChange}>
      <div className="relative">
        <ListboxButton className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 pr-12 text-left text-white outline-none focus:border-faintWhite transition-colors">
          {options.find((option) => option.value === value)?.label ?? value}
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
        </ListboxButton>
        <ListboxOptions className="mt-2 w-full rounded-xl border-2 border-faintWhite bg-primaryBg shadow-xl focus:outline-none z-[100]">
          {options.map((option, index) => (
            <ListboxOption
              key={option.value}
              value={option.value}
              className={[
                "cursor-pointer p-4 transition-colors data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70",
                index === 0 ? "rounded-t-xl" : "",
                index === options.length - 1 ? "rounded-b-xl" : "",
              ].join(" ")}
            >
              {option.label}
            </ListboxOption>
          ))}
        </ListboxOptions>
      </div>
    </Listbox>
  );
}

function PillMultiSelect<T extends string>({
  options,
  selected,
  onToggle,
}: {
  options: Array<{ value: T; label: string }>;
  selected: T[];
  onToggle: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const isSelected = selected.includes(option.value);
        return (
          <Button
            key={option.value}
            onClick={() => onToggle(option.value)}
            className={[
              "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              isSelected
                ? "bg-white text-primaryBg"
                : "bg-lighterBg/60 text-white/70 hover:bg-lighterBg hover:text-white",
            ].join(" ")}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}

function TimeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      type="time"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white outline-none focus:border-faintWhite transition-colors [color-scheme:dark]"
    />
  );
}

function createDraft(group: VisibilityConditionGroup): DraftState {
  return {
    groupId: group.id,
    name: group.name,
    platform: group.platform,
    condition: deepCopy(group.condition),
    original: group,
    status: "idle",
    message: null,
  };
}

function buildTargetFilter(target: { kind: TargetKind; value: number }) {
  if (target.kind === "item") {
    return { item_id: target.value };
  }
  if (target.kind === "base_item") {
    return { base_item_id: target.value };
  }
  return { category_id: target.value };
}

function sortGroupsByName(
  a: VisibilityConditionGroup,
  b: VisibilityConditionGroup,
) {
  return a.name.localeCompare(b.name);
}

function deepCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function labelForPlatform(platform: VisibilityPlatform): string {
  return (
    platformOptions.find((option) => option.value === platform)?.label ??
    platform
  );
}

function describeAssignmentPreview(
  effect: VisibilityEffect,
  isActive: boolean | null,
): string {
  if (isActive == null) {
    return "Preview unavailable.";
  }

  if (isActive) {
    return effect === "include"
      ? "Preview right now: this rule is active and forces rendering."
      : "Preview right now: this rule is active and hides this target.";
  }

  return "Preview right now: this rule is inactive, so visibility falls back to default or inherited rules.";
}

function createNextGroupName(
  existingNames: string[],
  baseName: string,
): string {
  const trimmedBaseName = baseName.trim() || "Visibility Group";
  const takenNames = new Set(
    existingNames.map((name) => name.trim().toLowerCase()),
  );

  if (!takenNames.has(trimmedBaseName.toLowerCase())) {
    return trimmedBaseName;
  }

  let suffix = 2;
  while (takenNames.has(`${trimmedBaseName} ${suffix}`.toLowerCase())) {
    suffix += 1;
  }

  return `${trimmedBaseName} ${suffix}`;
}
