import { useEffect, useState } from "react";
import { getLocations, Location } from "@/utils/async-utils";

export function useLocations(franchiseId: number) {
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchLocations() {
      try {
        setIsLoading(true);
        setError(null);
        const data = await getLocations(franchiseId.toString());
        if (data) {
          setLocations(data);
        } else {
          setError("Failed to fetch locations");
        }
      } catch (err) {
        console.error("Error fetching locations:", err);
        setError("Failed to fetch locations");
      } finally {
        setIsLoading(false);
      }
    }

    fetchLocations();
  }, [franchiseId]);

  return { locations, isLoading, error };
} 