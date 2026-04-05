"use client";

import { useMemo, useState, useEffect, useCallback, useRef } from "react";
import {
  Button,
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Input,
} from "@headlessui/react";
import { ChevronDown, ImagePlus, Loader2, PlusIcon } from "lucide-react";
import type { Category, ItemVariant, MenuItem, Rule } from "@zorgo";
import { API_BASE_URL, MenuStore, useModalStore, supabase, InventoryStore, type ForecastItem } from "@zorgo";
import { RuleButton } from "@/app/(dashboard)/menu/components/RuleButton";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import { openItemVariantModal, openRuleModal } from "@/components/ModalMounter";
import ModalBase from "@/components/ModalBase";

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

interface ItemModalProps {
  itemId?: number;
  categoryId?: number;
  // When opened from catering management, new items should default to catering.
  isCatering?: boolean;
}

export function ItemModal({ itemId, categoryId, isCatering }: ItemModalProps) {
  const categories = MenuStore((state) => state.categories);
  const items = MenuStore((state) => state.items);
  const goBack = useModalStore((state) => state.goBack);
  const setWorkingData = useModalStore((state) => state.setWorkingData);

  // Subscribe to workingData from store
  const workingItem = useModalStore(
    (state) => state.stack[state.stack.length - 1]?.workingData
  ) as MenuItem | undefined;

  const [query, setQuery] = useState("");
  const [feedsHowMany, setFeedsHowMany] = useState("");

  const isCateringMode = !!isCatering;

  const cateringCategory = useMemo(
    () => categories.find((c) => c.name?.trim().toLowerCase() === "catering"),
    [categories]
  );

  const allowedCategories = useMemo(() => {
    if (isCateringMode) {
      return cateringCategory ? [cateringCategory] : [];
    }
    // Prevent normal menu items from being moved into the reserved Catering category.
    return categories.filter(
      (c) => c.name?.trim().toLowerCase() !== "catering"
    );
  }, [categories, isCateringMode, cateringCategory]);

  // Initialize workingData once if empty
  useEffect(() => {
    if (workingItem) return;
    const fromStore = items.find((i) => i.base_item_id === itemId);

    const defaultCategoryId = isCateringMode
      ? (cateringCategory?.category_id ?? categoryId)
      : categoryId;

    const fresh = fromStore ?? createDefaultItem(defaultCategoryId);

    setWorkingData(
      isCateringMode && cateringCategory
        ? { ...fresh, category_id: cateringCategory.category_id }
        : fresh
    );
  }, [
    workingItem,
    items,
    itemId,
    categoryId,
    isCateringMode,
    cateringCategory,
    setWorkingData,
  ]);

  useEffect(() => {
    if (!isCateringMode || !workingItem || !cateringCategory) return;
    if (workingItem.category_id === cateringCategory.category_id) return;
    setWorkingData({
      ...workingItem,
      category_id: cateringCategory.category_id,
    });
  }, [isCateringMode, workingItem, cateringCategory, setWorkingData]);

  // Derived values
  const filteredCategories = allowedCategories.filter((c) =>
    c.name.toLowerCase().includes(query.toLowerCase())
  );

  const numVariants = workingItem?.variants.length;
  const originalItem = items.find((i) => i.base_item_id === itemId);

  const isModified = useMemo(() => {
    if (!originalItem) return true;
    return JSON.stringify(workingItem) !== JSON.stringify(originalItem);
  }, [workingItem, originalItem]);

  const currentCategory = useMemo(() => {
    return (
      allowedCategories.find(
        (c) => c.category_id === workingItem?.category_id
      ) ||
      allowedCategories.find((c) => c.category_id === categoryId) ||
      ({ name: "Select a Category", rules: [] } as unknown as Category)
    );
  }, [allowedCategories, workingItem?.category_id, categoryId]);

  const originalVariantCount = originalItem?.variants?.length ?? 0;
  const showBasePriceInput =
    numVariants === 1 && (!originalItem || originalVariantCount === 1);

  // Keep the single default variant's name in sync with the base item name.
  // This ensures new items (including catering) get a sensible default variant name.
  useEffect(() => {
    if (!workingItem) return;
    if (!workingItem.name) return;
    if (!workingItem.variants || workingItem.variants.length !== 1) return;

    const [variant] = workingItem.variants;
    if (!variant || variant.name === workingItem.name) return;

    setWorkingData({
      ...workingItem,
      variants: [{ ...variant, name: workingItem.name }],
    });
  }, [
    workingItem?.name,
    workingItem?.variants?.length,
    isCateringMode,
    itemId,
    categoryId,
    setWorkingData,
  ]);

  // Handlers
  const handleSave = () => {
    if (!isModified) {
      // do nothing
    } else if (originalItem) {
      MenuManagementStore.getState().updateBaseItem(workingItem!);
    } else {
      MenuManagementStore.getState().createBaseItem(workingItem!);
    }
    goBack();
  };

  const handleDelete = originalItem
    ? () =>
        MenuManagementStore.getState().deleteBaseItem(originalItem.base_item_id)
    : undefined;

  const handlePriceChange = (val: string) => {
    if (numVariants !== 1) return;
    const num = parseFloat(val);
    const newPrice = !isNaN(num) ? Math.round(num * 100) : 0;
    if (!workingItem?.variants[0]) return;

    const updatedVariant: ItemVariant = {
      ...workingItem!.variants[0],
      price: newPrice,
    };
    setWorkingData({ ...workingItem!, variants: [updatedVariant] });
  };

  // Guard while initializing
  if (!workingItem) return null;

  const cateringBlocked =
    isCateringMode &&
    (!cateringCategory || cateringCategory.category_id == null);

  return (
    <ModalBase
      title={originalItem ? "Customize Your Item" : "Create New Item"}
      description="Customize your items, the rules that come in it, and its variants."
      saveLabel={isModified ? "Save and Exit" : "Exit"}
      onSave={handleSave}
      onDelete={handleDelete}
    >
      <div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
        {/* Item Info Section */}
        <div className="flex flex-col gap-4">
          <div className="grid gap-2">
            {isCateringMode ? null : (
              <>
                <div className="font-bold text-xl">Item Info</div>
                <div className="text-gray-600">Category</div>
                <Combobox
                  as="div"
                  className="relative"
                  value={workingItem.category_id}
                  onChange={(input: number | null) => {
                    input &&
                      setWorkingData({ ...workingItem, category_id: input });
                  }}
                  onClose={() => setQuery("")}
                >
                  <ComboboxInput
                    className="w-full rounded-lg border-2 p-4 outline-none data-[focus]:border-zirple-300"
                    aria-label="Category"
                    displayValue={(category_id: number) =>
                      allowedCategories.find(
                        (c) => c.category_id === category_id
                      )?.name || "No category found"
                    }
                    onChange={(event) => setQuery(event.target.value)}
                  />

                  <ComboboxButton className="group absolute inset-y-0 right-8">
                    <ChevronDown />
                  </ComboboxButton>

                  <ComboboxOptions
                    anchor="bottom start"
                    className="w-[var(--input-width)] border-2 border-gray-200 bg-white shadow-xl rounded-lg max-h-60 z-[9999] [--anchor-gap:8px]"
                  >
                    {filteredCategories.length === 0 && query !== "" ? (
                      <div className="relative cursor-default select-none p-4 text-gray-700">
                        Nothing found.
                      </div>
                    ) : (
                      filteredCategories.map((category) => (
                        <ComboboxOption
                          key={category.category_id}
                          value={category.category_id}
                          className="cursor-default items-center rounded-md p-4 select-none data-[focus]:bg-gray-200"
                        >
                          {category.name}
                        </ComboboxOption>
                      ))
                    )}
                  </ComboboxOptions>
                </Combobox>
              </>
            )}
          </div>

          {isCateringMode && !originalItem && (
            <div className="grid gap-2">
              <div className="text-gray-600">Catering Type</div>
              <div className="flex gap-2">
                <Button
                  onClick={() =>
                    setWorkingData({ ...workingItem, per_person: true })
                  }
                  className={[
                    "flex-1 rounded-lg border-2 p-4 text-center font-semibold transition",
                    workingItem.per_person === true
                      ? "border-zirple-300 bg-zirple-100 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
                  ].join(" ")}
                >
                  Per-person
                </Button>
                <Button
                  onClick={() =>
                    setWorkingData({ ...workingItem, per_person: false })
                  }
                  className={[
                    "flex-1 rounded-lg border-2 p-4 text-center font-semibold transition",
                    workingItem.per_person === false
                      ? "border-zirple-300 bg-zirple-100 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
                  ].join(" ")}
                >
                  Tray-style
                </Button>
              </div>
            </div>
          )}

          {/* Name Input */}
          <div className="grid gap-2">
            <div className="text-gray-600">Item Name</div>
            <Input
              placeholder="Enter Item Name"
              onChange={(e) =>
                setWorkingData({ ...workingItem, name: e.target.value })
              }
              value={workingItem.name}
              type="text"
              className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
            />
          </div>

          {/* Price Input (Single Variant) */}
          {showBasePriceInput && (
            <div className="grid gap-2">
              <div className="text-gray-600">Base Price ($)</div>
              <Input
                placeholder={`$${(workingItem.variants[0]!.price / 100).toFixed(2)}`}
                onChange={(e) => handlePriceChange(e.target.value)}
                defaultValue={(workingItem.variants[0]!.price / 100).toFixed(2)}
                type="number"
                step="0.01"
                className="w-full rounded-lg border border-gray-500 bg-white p-4 shadow-lg focus:outline-zirple-300"
              />
            </div>
          )}

          {/* for tray style*/}
          {isCateringMode && workingItem.per_person === false && (
            <div className="grid gap-2">
              <div className="text-gray-600">Feeds how many people</div>
              <Input
                placeholder="e.g. 10"
                onChange={(e) => setFeedsHowMany(e.target.value)}
                value={feedsHowMany}
                type="number"
                min={0}
                className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
              />
              <div className="text-sm text-gray-500">
                This field is not persisted yet; we&apos;ll wire it up later.
              </div>
            </div>
          )}
        </div>

        {originalItem && <BottleneckBadge itemId={originalItem.base_item_id} />}

        {/* Image Upload Section */}
        {originalItem && (
          <ItemImageUpload
            baseItemId={originalItem.base_item_id}
          />
        )}

        {/* Variants Section */}
        {originalItem && (
          <div className="grid gap-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-xl">Variants</h2>
              <Button
                onClick={() =>
                  openItemVariantModal(
                    workingItem.base_item_id,
                    undefined,
                    currentCategory.category_id
                  )
                }
                className="flex justify-between gap-4 p-2 px-4 bg-zirple-200 hover:bg-zirple-300 transition rounded-xl"
              >
                <PlusIcon className="text-white" />
              </Button>
            </div>

            {numVariants === 1 && (
              <p className="text-gray-600">
                You currently only have one variant. Add variants to express new
                sizes or types of an item!
              </p>
            )}

            {numVariants && numVariants > 1 && (
              <div className="grid gap-4">
                {workingItem.variants.map((variant) => (
                  <Button
                    className="gap-2 transform rounded-xl w-full bg-gray-100 hover:bg-gray-200 transition shadow-md p-4 pr-10 md:pr-4 flex justify-between items-center"
                    key={variant.item_id}
                    onClick={() =>
                      openItemVariantModal(
                        workingItem.base_item_id,
                        variant.item_id,
                        currentCategory.category_id
                      )
                    }
                  >
                    <div className="grid text-left">
                      <h3 className="font-bold">{variant.name}</h3>
                      <h4 className="text-gray-600">
                        {"$" + (variant.price / 100).toFixed(2)}
                      </h4>
                    </div>

                    <h3 className="text-gray-600">
                      "{variant.name} {workingItem.name}"
                    </h3>
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Rules (Modifications) Section */}
        {originalItem && (
          <div className="grid gap-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-xl">
                {workingItem.per_person === true
                  ? "Item Choices"
                  : "Modifications"}
              </h2>

              {/* new rule button */}
              <Button
                onClick={() =>
                  openRuleModal({
                    modificationType: "item",
                    parentName: workingItem.name,
                    parentId: workingItem.base_item_id,
                  })
                }
                className="flex justify-between gap-4 p-2 px-4 bg-zirple-200 hover:bg-zirple-300 transition rounded-xl"
              >
                <PlusIcon className="text-white" />
              </Button>
            </div>

            {/* Empty State */}
            {(workingItem.rules?.length || 0) +
              (currentCategory.rules?.length || 0) ===
              0 && (
              <div className="grid gap-2">
                <p className="text-gray-600">
                  You currently don't have any modifications for this item or
                  category.
                </p>
              </div>
            )}

            {/* Item Rules */}
            {workingItem.rules && (
              <div className="grid gap-4">
                {workingItem.rules.map((rule) => (
                  <RuleButton
                    key={rule.rule_id}
                    rule={rule}
                    parentType={
                      workingItem.per_person !== null
                        ? workingItem.per_person === true
                          ? "catering_tray"
                          : "catering_individual"
                        : "item"
                    }
                    parentName={workingItem.name}
                    parentId={workingItem.base_item_id}
                    onClick={(r) =>
                      openRuleModal({
                        modificationType: "item",
                        parentName: workingItem.name,
                        parentId: workingItem.base_item_id,
                        rule: r,
                      })
                    }
                  />
                ))}
              </div>
            )}

            {/* Category Rules */}
            {currentCategory.rules && (
              <div className="grid gap-4">
                {currentCategory.rules.map((rule) => (
                  <RuleButton
                    key={rule.rule_id}
                    rule={rule}
                    parentType="category"
                    parentName={currentCategory.name}
                    parentId={currentCategory.category_id}
                    onClick={(r) =>
                      openRuleModal({
                        modificationType: "item",
                        parentName: workingItem.name,
                        parentId: workingItem.base_item_id,
                        rule: r,
                      })
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ModalBase>
  );
}

type UploadStatus = "idle" | "uploading" | "processing" | "done" | "error";

function ItemImageUpload({
  baseItemId,
}: {
  baseItemId: number;
}) {

  const imagePath = MenuStore(
    (state) => state.items.find((i) => i.base_item_id === baseItemId)?.image_path
  );

  const [status, setStatus] = useState<UploadStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!imagePath) {
      setSignedUrl(null);
      return;
    }
    
    let cancelled = false;
    supabase.storage
      .from("product-images")
      .createSignedUrl(imagePath, 3600)
      .then(({ data, error: urlError }) => {
        if (cancelled) return;
        if (urlError || !data?.signedUrl) {
          setSignedUrl(null);
          return;
        }
        setSignedUrl(data.signedUrl);
      });
    return () => { cancelled = true; };
  }, [imagePath]);

  const displayUrl = previewUrl || signedUrl;

  const handleFileSelect = useCallback(
    async (file: File) => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      setStatus("uploading");
      setError(null);

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (!token) throw new Error("Not authenticated");

        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch(`${API_BASE_URL}/item-image/${baseItemId}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || `Upload failed (${res.status})`);
        }

        setStatus("processing");
      } catch (err: any) {
        setStatus("error");
        setError(err.message || "Upload failed");
      }
    },
    [baseItemId, previewUrl]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith("image/")) handleFileSelect(file);
    },
    [handleFileSelect]
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFileSelect(file);
    },
    [handleFileSelect]
  );

  useEffect(() => {
    if (status === "processing" && imagePath) {
      setStatus("done");
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
    }
  }, [imagePath]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const statusLabel: Record<UploadStatus, string> = {
    idle: "",
    uploading: "Uploading...",
    processing: "Processing image — this may take a moment",
    done: "Image updated",
    error: error || "Something went wrong",
  };

  return (
    <div className="grid gap-2">
      <div className="font-bold text-xl">Item Image</div>

      <div
        onClick={() => status !== "uploading" && fileInputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        className={[
          "relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 transition cursor-pointer",
          status === "uploading"
            ? "border-zirple-300 bg-zirple-100/10 pointer-events-none"
            : "border-gray-300 hover:border-zirple-300 hover:bg-gray-50",
        ].join(" ")}
      >
        {displayUrl ? (
          <img
            src={displayUrl}
            alt="Item"
            className="max-h-48 rounded-lg object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-gray-400">
            <ImagePlus size={40} />
            <span className="text-sm">
              Click or drag an image here
            </span>
          </div>
        )}

        {status === "uploading" && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/70">
            <Loader2 className="animate-spin text-zirple-300" size={32} />
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleInputChange}
      />

      {status !== "idle" && (
        <p
          className={[
            "text-sm",
            status === "error" ? "text-red-500" : "text-gray-500",
          ].join(" ")}
        >
          {statusLabel[status]}
        </p>
      )}
    </div>
  );
}

function BottleneckBadge({ itemId }: { itemId: number }) {
  const allComponents = MenuStore((s) => s.components);
  const forecast = InventoryStore((s) => s.forecast);

  const bottleneck = useMemo(() => {
    const itemComps = (allComponents || []).filter((c) => c.item_id === itemId);
    if (itemComps.length === 0) return null;

    const forecastByName = new Map<string, ForecastItem>();
    for (const f of forecast) forecastByName.set(f.name.toLowerCase(), f);

    let worst: ForecastItem | null = null;
    for (const comp of itemComps) {
      const f = forecastByName.get(comp.name.toLowerCase());
      if (!f) continue;
      if (!worst || (f.hoursUntilEmpty !== null && (worst.hoursUntilEmpty === null || f.hoursUntilEmpty < worst.hoursUntilEmpty))) {
        worst = f;
      }
    }
    return worst;
  }, [allComponents, forecast, itemId]);

  if (!bottleneck) return null;

  const formatH = (h: number | null) => {
    if (h === null) return "—";
    if (h === 0) return "Out now";
    if (h < 24) return `${h.toFixed(1)}h left`;
    return `${(h / 24).toFixed(1)}d left`;
  };

  const colorClass = bottleneck.status === "red"
    ? "border-red-200 bg-red-50 text-red-700"
    : bottleneck.status === "yellow"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <div className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${colorClass}`}>
      <span className="font-medium">
        {bottleneck.status === "green" ? "Stock OK" : `${bottleneck.name} — ${formatH(bottleneck.hoursUntilEmpty)}`}
      </span>
      {bottleneck.status !== "green" && (
        <span className="inline-flex h-2 w-2 rounded-full bg-current" />
      )}
    </div>
  );
}

function createDefaultItem(categoryId?: number): MenuItem {
  return {
    base_item_id: 0,
    name: "",
    franchise_id: 0,
    category_id: categoryId || 0,
    per_person: null,
    variants: [
      {
        item_id: 0,
        name: "Standard",
        price: 0,
        components: [],
        rules: [],
      },
    ],
    rules: [],
  };
}
