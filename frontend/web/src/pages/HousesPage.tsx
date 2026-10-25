import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { ArrowRight, Users } from "lucide-react";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { HouseMark } from "@/components/ui/HouseMark";
import { PageHeader } from "@/components/ui/PageHeader";
import { Surface } from "@/components/ui/Surface";
import { houseBrand } from "@/lib/branding";
import { listItem, stagger } from "@/lib/motion";

interface House {
  id: number;
  name: string;
  description: string | null;
  // Backend HouseResource exposes the brand color as `color_hex`.
  color_hex: string | null;
  motto: string | null;
  members_count?: number;
}

interface ListResult {
  data: House[];
  meta: { current_page: number; last_page: number; total: number };
}

export function HousesPage() {
  const query = useQuery({
    queryKey: ["houses"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses");
      return ((data as unknown as ListResult) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="House records"
        title="Houses"
        description="Identity, roster size and standing for each competing house. House colors are supplied by the records themselves, never hardcoded here."
        actions={
          <Link
            to="/rankings"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-accent"
          >
            View standings
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        emptyHint="Houses are created by administrators during system setup."
        render={(result) => (
          <motion.ul
            variants={stagger(0.06)}
            initial="hidden"
            animate="visible"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {result.data.map((house) => (
              <HouseCard key={house.id} house={house} />
            ))}
          </motion.ul>
        )}
      />
    </div>
  );
}

function HouseCard({ house }: { house: House }) {
  const brand = houseBrand(house.name);

  return (
    <motion.li variants={listItem} className="h-full">
      <Surface
        padding="md"
        className="flex h-full flex-col gap-4 transition-shadow duration-300 ease-quint hover:shadow-elev-3"
      >
        <div className="flex items-start gap-4">
          {brand ? (
            <HouseMark slug={brand.slug} className="h-14 w-14 shrink-0 text-xl" />
          ) : (
            <span
              aria-hidden="true"
              className="h-14 w-14 shrink-0 rounded-xl"
              style={{ backgroundColor: house.color_hex ?? "var(--primary)" }}
            />
          )}
          <div className="min-w-0 pt-0.5">
            <h2 className="text-lg font-semibold tracking-tight">{house.name}</h2>
            {house.motto && (
              <p className="mt-0.5 text-sm italic leading-snug text-muted-foreground">
                “{house.motto}”
              </p>
            )}
          </div>
        </div>

        {house.description && (
          <p className="text-sm leading-relaxed text-muted-foreground">{house.description}</p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          {house.members_count !== undefined ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <Users className="h-4 w-4" aria-hidden="true" />
              <span className="tabular font-medium text-foreground">{house.members_count}</span>
              members
            </span>
          ) : (
            <span />
          )}
          <Link
            to="/rankings"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Standings
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Surface>
    </motion.li>
  );
}
