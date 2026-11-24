import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw, ScrollText, Trophy, Users } from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { ExportButton } from "@/components/ui/ExportButton";
import { HouseMark } from "@/components/ui/HouseMark";
import { IconButton } from "@/components/ui/IconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Surface } from "@/components/ui/Surface";
import { useAuth } from "@/features/auth/AuthContext";
import { HouseLedgerDialog } from "@/features/points/HouseLedgerDialog";
import { houseBrand } from "@/lib/branding";
import { canViewReports, canViewStudents } from "@/lib/roles";
import { listItem, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface House {
  id: number;
  name: string;
  description: string | null;
  // Backend HouseResource exposes the brand color as `color_hex`.
  color_hex: string | null;
  motto: string | null;
  members_count?: number;
}

interface HouseStanding {
  rank: number;
  total_points: number;
}

/** Live figures joined onto a house card from the standings and reports APIs. */
interface HouseFigures {
  members?: number;
  standing?: HouseStanding;
}

interface ListResult {
  data: House[];
  meta: { current_page: number; last_page: number; total: number };
}

export function HousesPage() {
  const [ledgerHouse, setLedgerHouse] = useState<{ id: number; name: string } | null>(null);

  const { user } = useAuth();
  const role = user?.role ?? "";

  // Standings are readable by every role; the backend owns rank and totals.
  const standings = useQuery({
    queryKey: ["rankings"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/rankings");
      const body = data as unknown as { data?: Array<HouseStanding & { house_id: number }> };
      return body?.data ?? [];
    },
  });

  // Roster size comes from the membership report (role-scoped by the API: an
  // officer only receives their own house). Staff only, so students never fire
  // a request the backend would refuse.
  const membership = useQuery({
    queryKey: ["reports", "membership", "house-totals"],
    enabled: canViewReports(role),
    queryFn: async () => {
      const { data } = await client.GET("/v1/reports/membership", {
        params: { query: { per_page: 1 } as never },
      });
      const body = data as unknown as {
        meta?: { houses?: Array<{ house_id: number; members: number }> };
      };
      return body?.meta?.houses ?? [];
    },
  });

  const figures = (houseId: number): HouseFigures => ({
    members: membership.data?.find((h) => h.house_id === houseId)?.members,
    standing: standings.data?.find((r) => r.house_id === houseId),
  });

  const query = useQuery({
    queryKey: ["houses"],
    queryFn: async () => {
      const { data, error } = await client.GET("/v1/houses");
      if (error) throw new Error(error.message ?? "The house records could not be loaded.");
      return (
        (data as unknown as ListResult) ?? {
          data: [],
          meta: { current_page: 1, last_page: 1, total: 0 },
        }
      );
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="House records"
        title="Houses"
        description="Identity, roster size and standing for each competing house. House colors are supplied by the records themselves, never hardcoded here."
        actions={
          <>
            <IconButton
              label="Refresh houses"
              icon={RefreshCw}
              busy={query.isFetching || standings.isFetching || membership.isFetching}
              onClick={() => {
                void query.refetch();
                void standings.refetch();
                if (canViewReports(role)) void membership.refetch();
              }}
            />
            <Link
              to="/rankings"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface-2 px-4 text-sm font-medium transition-colors hover:border-primary/45 hover:bg-accent"
            >
              View standings
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </>
        }
      />

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        emptyHint="Houses are created by administrators during system setup."
        render={(result) => (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                {result.meta.total || result.data.length}{" "}
                {(result.meta.total || result.data.length) === 1 ? "house" : "houses"}
              </p>
              <ExportButton
                filename="houses-page.csv"
                label="Export"
                rows={result.data}
                columns={[
                  { header: "House", value: (house) => house.name },
                  { header: "Motto", value: (house) => house.motto },
                  { header: "Active members", value: (house) => figures(house.id).members },
                  { header: "Rank", value: (house) => figures(house.id).standing?.rank },
                  { header: "Points", value: (house) => figures(house.id).standing?.total_points },
                  { header: "Colour", value: (house) => house.color_hex },
                  { header: "Description", value: (house) => house.description },
                ]}
              />
            </div>

            <motion.ul
              variants={stagger(0.06)}
              initial="hidden"
              animate="visible"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {result.data.map((house) => (
                <HouseCard
                  key={house.id}
                  house={house}
                  figures={figures(house.id)}
                  canBrowseMembers={canViewStudents(role)}
                  onOpenLedger={() => setLedgerHouse({ id: house.id, name: house.name })}
                />
              ))}
            </motion.ul>
          </div>
        )}
      />

      {ledgerHouse && (
        <HouseLedgerDialog
          houseId={ledgerHouse.id}
          houseName={ledgerHouse.name}
          onClose={() => setLedgerHouse(null)}
        />
      )}
    </div>
  );
}

function HouseCard({
  house,
  figures,
  canBrowseMembers,
  onOpenLedger,
}: {
  house: House;
  figures: HouseFigures;
  canBrowseMembers: boolean;
  onOpenLedger: () => void;
}) {
  const brand = houseBrand(house.name);

  return (
    <motion.li variants={listItem} className="h-full">
      <Surface
        padding="md"
        className={cn(
          "relative flex h-full flex-col gap-4 overflow-hidden transition-shadow duration-300 ease-quint hover:shadow-elev-3",
          // The card is the house: its identity colour fills the panel at
          // paper strength, so a page of three cards reads as Java, Python and
          // Perl from across the room.
          brand ? `${brand.lineClass} ${brand.washClass}` : "border-border bg-card",
        )}
      >
        {/* House colour is the only house-scoped accent allowed, and it is
            always paired with the house name below — never colour alone. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1"
          style={{ backgroundColor: brand?.colorVar ?? "var(--line-strong)" }}
        />
        <div className="flex items-start gap-4 pt-1">
          {brand ? (
            <HouseMark slug={brand.slug} className="h-16 w-16" />
          ) : (
            <span
              aria-hidden="true"
              className="h-14 w-14 shrink-0 rounded-xl"
              style={{ backgroundColor: house.color_hex ?? "var(--primary)" }}
            />
          )}
          <div className="min-w-0 pt-0.5">
            <h2 className="text-[1.35rem] font-medium leading-tight tracking-[-0.02em]">
              {house.name}
            </h2>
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

        <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-border pt-3">
          <div>
            <dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Members
            </dt>
            <dd className="tabular mt-1 text-xl font-medium tracking-[-0.02em]">
              {figures.members ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              {figures.standing ? `Rank ${figures.standing.rank}` : "Standing"}
            </dt>
            <dd className="tabular mt-1 text-xl font-medium tracking-[-0.02em]">
              {figures.standing ? (
                <>
                  {figures.standing.total_points}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">pts</span>
                </>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {canBrowseMembers && (
            <Link
              to={`/students?house=${house.id}`}
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Members
            </Link>
          )}
          <Button variant="ghost" size="sm" onClick={onOpenLedger}>
            <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
            Ledger
          </Button>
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
