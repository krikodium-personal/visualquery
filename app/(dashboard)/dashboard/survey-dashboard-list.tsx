"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, FolderInput } from "lucide-react";
import { toast } from "sonner";
import { moveSurveysToGroup } from "@/actions/survey-groups";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SurveyCard } from "./survey-card";
import { SurveyGroupBar } from "./survey-group-bar";
import type { SurveyGroupOption } from "./survey-row-dialogs";

type ListSurvey = {
  id: string;
  title: string;
  status: "draft" | "published" | "closed";
  slug: string;
  responseCount: number;
  updatedAt: string;
  groupId: string | null;
};

export function SurveyDashboardList({
  surveys,
  groups,
  groupCounts,
  total,
  ungrouped,
  selectedGroup,
  emptyMessage,
}: {
  surveys: ListSurvey[];
  groups: SurveyGroupOption[];
  groupCounts: Record<string, number>;
  total: number;
  ungrouped: number;
  selectedGroup: string;
  emptyMessage: string;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();
  // Only count what is still on screen (a filter change or a move can remove rows).
  const selectedIds = surveys.filter((survey) => picked.has(survey.id)).map((survey) => survey.id);

  function togglePicked(id: string, on: boolean) {
    setPicked((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function moveSelected(groupId: string | null, label: string) {
    startTransition(async () => {
      const result = await moveSurveysToGroup(selectedIds, groupId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        selectedIds.length === 1 ? `Encuesta movida a ${label}` : `${selectedIds.length} encuestas movidas a ${label}`,
      );
      setPicked(new Set());
      router.refresh();
    });
  }

  const bulkMenu =
    selectedIds.length > 0 ? (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={isPending} />}>
          <FolderInput className="size-4" />
          {isPending ? "Moviendo..." : `Mover seleccionados (${selectedIds.length}) a:`}
          <ChevronDown className="size-3.5 opacity-70" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-56 p-1">
          {groups.length === 0 ? (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">Todavía no tienes grupos. Crea uno con «Nuevo grupo».</p>
          ) : (
            groups.map((group) => (
              <DropdownMenuItem key={group.id} className="cursor-pointer px-2 py-2" onClick={() => moveSelected(group.id, `«${group.name}»`)}>
                <span className="truncate">{group.name}</span>
              </DropdownMenuItem>
            ))
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="cursor-pointer px-2 py-2" onClick={() => moveSelected(null, "«Sin grupo»")}>
            Sin grupo
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  return (
    <>
      <SurveyGroupBar
        groups={groups.map((group) => ({ ...group, count: groupCounts[group.id] ?? 0 }))}
        total={total}
        ungrouped={ungrouped}
        selected={selectedGroup}
        leftSlot={bulkMenu}
      />

      {surveys.length === 0 ? (
        <div className="rounded-lg border bg-card py-12 text-center text-muted-foreground">{emptyMessage}</div>
      ) : (
        <div className="rounded-lg border bg-background px-3 sm:px-4">
          {surveys.map((survey) => (
            <SurveyCard
              key={survey.id}
              {...survey}
              groups={groups}
              selected={picked.has(survey.id)}
              onSelectedChange={(on) => togglePicked(survey.id, on)}
            />
          ))}
        </div>
      )}
    </>
  );
}
