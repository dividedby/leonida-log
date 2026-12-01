import { ChecklistRow } from "@/components/ChecklistRow/ChecklistRow";
import { chipNodes } from "@/components/Chip/Chip";
import { PoiSpoiler } from "@/components/PoiSpoiler/PoiSpoiler";
import { TrainingPlaceRow } from "@/components/TrainingPlaceRow/TrainingPlaceRow";
import { SPOILERED_NAME, type PlaceRowView } from "@/lib/places";
import { setPoiFound } from "./more/places/actions";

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
  const shared = {
    id: row.id,
    label: row.name,
    checked: row.found,
    tag: row.area?.name,
    chips: chipNodes(row.chips),
    action: setPoiFound,
  };
  if (row.spoilered) {
    return (
      <ChecklistRow
        {...shared}
        ariaLabel={row.accessibleName ?? SPOILERED_NAME}
        spoiler={<PoiSpoiler name={row.name} description={row.description} />}
      />
    );
  }
  return (
    <ChecklistRow
      {...shared}
      description={sheet ? row.detail : row.description}
    />
  );
}
