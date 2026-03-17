"use client";

import { useState, useEffect, useMemo } from "react";
import { AuthStore, ComponentIngredientStore, LocationStore, MenuStore } from "@zorgo";
import { Button } from "@headlessui/react";
import { Plus } from "lucide-react";
import { openItemModal } from "@/components/ModalMounter";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";

export default function MenuPage() {
  // ensures user is logged in
  const user = AuthStore((state) => state.user);
  const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
  const franchiseId = LocationStore((state) => state.franchiseId);

  // get items & categories from menu store
  const items = MenuStore((state) => state.items);
  const categories = MenuStore((state) => state.categories);

  // filter & link items to categories
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!franchiseId) return;
    // Ensure MenuStore uses the authenticated franchise (MenuStore is persisted and may rehydrate stale ids)
    MenuStore.getState().setFranchiseId(franchiseId);
    MenuStore.getState().start();
    ComponentIngredientStore.getState().start();
  }, [franchiseId]);

  const cateringCategory = useMemo(
    () => categories.find((c) => c.name?.trim().toLowerCase() === "catering"),
    [categories]
  );

  const cateringItems = useMemo(() => {
    if (!cateringCategory) return [];
    return items.filter(
      (i) =>
        i.category_id === cateringCategory.category_id &&
        i.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [cateringCategory, items, searchQuery]);

  const perPersonItems = useMemo(
    () => cateringItems.filter((i) => i.per_person === true),
    [cateringItems]
  );

  const trayItems = useMemo(
    () => cateringItems.filter((i) => i.per_person === false),
    [cateringItems]
  );

  const unclassifiedItems = useMemo(
    () => cateringItems.filter((i) => i.per_person == null),
    [cateringItems]
  );

  useEffect(() => {
    if (cateringCategory) return;
    // should autocreate the category
    MenuManagementStore.getState().createCategory("Catering");
  }, [cateringCategory]);

  if (!user) {
    return (
      <div className="min-h-screen flex flex-row gap-4 items-center justify-center">
        <p className="text-muted-foreground">
          Please log in to manage your menu.
        </p>
        <Button
          onClick={() => signInWithGoogle()}
          className="p-4 bg-zirple-200 text-white rounded-lg hover:bg-zirple-300"
        >
          Log in
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-screen p-8 flex flex-col gap-8">
      <div className="flex justify-between flex-col lg:flex-row gap-4">
        <div className="text-4xl font-black">Catering</div>
        <Button
          onClick={() =>
            openItemModal(undefined, cateringCategory?.category_id, {
              isCatering: true,
            })
          }
          className="flex gap-2 bg-zirple-200 text-white p-3 rounded-md shadow-md hover:bg-zirple-300 transition"
        >
          <Plus strokeWidth={3} />
          <div className="">New Catering Item</div>
        </Button>
      </div>

      <div className="flex flex-col gap-4 w-full">
        <div className="flex items-center gap-3">
          <div className="text-2xl font-bold">Per-person</div>
        </div>

        {perPersonItems.length === 0 ? (
          <div className="text-gray-600">No per-person catering items yet.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {perPersonItems.map((item) => (
              <Button
                onClick={() =>
                  openItemModal(
                    item.base_item_id,
                    cateringCategory?.category_id,
                    {
                      isCatering: true,
                    }
                  )
                }
                className="flex items-center align-middle bg-gray-100 transition hover:bg-gray-200 flex-col gap-2 p-8 py-4 lg:py-8 rounded-lg shadow-lg"
                key={item.base_item_id}
              >
                <div className="text-xl font-bold capitalize text-ellipsis line-clamp-2 lg:line-clamp-1">
                  {item.name}
                </div>
                <div className="">{`${item.variants.length} variants`}</div>
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Tray-style items */}
      <div className="flex flex-col gap-4 w-full">
        <div className="flex items-center gap-3">
          <div className="text-2xl font-bold">Tray-style</div>
        </div>

        {trayItems.length === 0 ? (
          <div className="text-gray-600">No tray-style catering items yet.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {trayItems.map((item) => (
              <Button
                onClick={() =>
                  openItemModal(
                    item.base_item_id,
                    cateringCategory?.category_id,
                    {
                      isCatering: true,
                    }
                  )
                }
                className="flex items-center align-middle bg-gray-100 transition hover:bg-gray-200 flex-col gap-2 p-8 py-4 lg:py-8 rounded-lg shadow-lg"
                key={item.base_item_id}
              >
                <div className="text-xl font-bold capitalize text-ellipsis line-clamp-2 lg:line-clamp-1">
                  {item.name}
                </div>
                <div className="">{`${item.variants.length} variants`}</div>
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
