import { ChecklistRow } from "@/components/ChecklistRow/ChecklistRow";
import { Chip } from "@/components/Chip/Chip";
import { PoiSpoiler } from "@/components/PoiSpoiler/PoiSpoiler";
import { TrainingPlaceRow } from "@/components/TrainingPlaceRow/TrainingPlaceRow";
import type { ChipSpec } from "@/lib/home";
import type { PlaceRowView } from "@/lib/places";
import { setPoiFound } from "./more/places/actions";

function chipNodes(chips: ChipSpec[]) {
  return chips.length === 0 ? undefined : (
    <>
      {chips.map((chip) => (
        <Chip key={chip.variant} variant={chip.variant}>
          {chip.text}
        </Chip>
      ))}
    </>
  );
}

/**
 * One POI row, shared by the Places screen and the area sheets: a found
 * checkbox row for a discovery POI (an unfound spoilered easter egg behind its
 * PoiSpoiler bar), a plain row for a service POI. What the row shows (area tag,
 * detail, description) is the view's: the area sheet's view leaves out its own
 * area's tag. On the sheet (`sheet`) a discovery row's line under its name is
 * its detail ("Landmark"), not a description.
 */
export function PlaceRow({
  row,
  sheet = false,
}: {
  row: PlaceRowView;
  sheet?: boolean;
}) {
  if (row.found === undefined) {
    return (
      <TrainingPlaceRow
        name={row.name}
        tag={row.area?.name}
        detail={row.detail}
        chips={chipNodes(row.chips)}
      />
    );
  }
  return (
    <ChecklistRow
      id={row.id}
      label={row.name}
      checked={row.found}
      tag={row.area?.name}
      chips={chipNodes(row.chips)}
      action={setPoiFound}
      ariaLabel={row.spoilered ? row.accessibleName : undefined}
      description={
        row.spoilered ? undefined : sheet ? row.detail : row.description
      }
      spoiler={
        row.spoilered ? (
          <PoiSpoiler name={row.name} description={row.description} />
        ) : undefined
      }
    />
  );
}
