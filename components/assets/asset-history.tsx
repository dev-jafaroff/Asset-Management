import {
  ArrowDownToLine,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { IconTile } from "@/components/shared/icon-tile";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  listAssetHistory,
  type AssetHistoryEvent,
  type FieldChange,
} from "@/lib/assets/asset-detail";
import { getAssetPath } from "@/lib/assets/asset-types";
import { getAssetDisplayName } from "@/lib/assets/format";
import type { AssetEventType, AssetType } from "@/lib/generated/prisma/enums";
import { getUserPath } from "@/lib/users/queries";
import { DateTime } from "@/components/shared/date-time";

type EventStyle = {
  label: string;
  icon: LucideIcon;
  // Colors of the icon tile; empty keeps the muted default.
  tone?: string;
  // Joins the label and the person, e.g. "Checked out to Aysel Huseynova".
  targetPreposition?: string;
};

const eventStyles: Record<AssetEventType, EventStyle> = {
  CREATED: { label: "Created", icon: Plus },
  UPDATED: { label: "Updated", icon: Pencil },
  CHECKOUT: {
    label: "Checked out",
    icon: LogOut,
    tone: "bg-primary/10 text-primary",
    targetPreposition: "to",
  },
  CHECKIN: { label: "Checked in", icon: LogIn, targetPreposition: "from" },
  SYNC: {
    label: "Intune sync",
    icon: RefreshCw,
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  IMPORTED: {
    label: "Imported from Snipe-IT",
    icon: ArrowDownToLine,
    tone: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
};

type HistoryCardProps = {
  title?: string;
  count?: number;
  // Shown in place of the count, e.g. a link to the full history.
  action?: ReactNode;
  children: ReactNode;
};

// The card around a history list; the count shows once it is loaded.
// Also used by the accessory page.
export function HistoryCard({
  title = "History",
  count,
  action,
  children,
}: HistoryCardProps) {
  const header =
    action ??
    (count !== undefined && (count === 1 ? "1 event" : `${count} events`));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {header && (
          <CardAction className="text-xs text-muted-foreground">
            {header}
          </CardAction>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function ChangeList({ changes }: { changes: FieldChange[] }) {
  return (
    <ul className="mt-1.5 space-y-0.5 rounded-md bg-muted px-2.5 py-1.5 text-xs">
      {changes.map(({ field, from, to }) => (
        <li key={field}>
          {field} <del className="text-muted-foreground">{from ?? "—"}</del>
          {" → "}
          <ins className="no-underline">{to ?? "—"}</ins>
        </li>
      ))}
    </ul>
  );
}

const LINK_CLASS = "font-medium text-primary hover:underline";

type LinkedPerson = { id: number; displayName: string };

// A person in a history entry, linked to their page.
export function PersonLink({
  person,
  className = LINK_CLASS,
}: {
  person: LinkedPerson;
  className?: string;
}) {
  return (
    <Link href={getUserPath(person.id)} className={className}>
      {person.displayName}
    </Link>
  );
}

type LinkedAsset = Parameters<typeof getAssetDisplayName>[0] & {
  type: AssetType;
};

// An asset in a history entry, linked to its page.
export function AssetLink({ asset }: { asset: LinkedAsset }) {
  return (
    <Link href={getAssetPath(asset.type, asset.id)} className={LINK_CLASS}>
      {getAssetDisplayName(asset)}
    </Link>
  );
}

// What an event is about, after its label: the person on an asset page
// ("Checked out to Aysel Huseynova"), the asset on a person's page.
export type HistorySubject<Event> = (
  event: Event,
  style: EventStyle,
) => ReactNode;

type HistoryEntryProps<Event extends AssetHistoryEvent> = {
  event: Event;
  isLast: boolean;
  subject: HistorySubject<Event>;
};

type TimelineItemProps = {
  icon: LucideIcon;
  // Colors of the icon tile; empty keeps the muted default.
  tone?: string;
  // What happened, e.g. "Checked out PC-00016 to Aysel Huseynova".
  title: ReactNode;
  actor: LinkedPerson | null;
  date: Date;
  changes?: FieldChange[];
  note?: string | null;
  isLast: boolean;
};

// One entry of a history timeline: icon, what happened, who and when, then
// the changed fields and the note. Shared by asset and accessory history.
export function TimelineItem({
  icon,
  tone,
  title,
  actor,
  date,
  changes = [],
  note,
  isLast,
}: TimelineItemProps) {
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {/* Line joining this event to the next (older) one. */}
      {!isLast && (
        <span
          aria-hidden
          className="absolute top-8.5 bottom-1 left-3.75 w-px bg-border"
        />
      )}
      <IconTile icon={icon} size="md" className={tone} />
      <div className="min-w-0 flex-1 pt-1">
        <p>{title}</p>
        <p className="text-xs text-muted-foreground">
          {actor && (
            <>
              by{" "}
              <PersonLink
                person={actor}
                className="hover:text-foreground hover:underline"
              />
              {" · "}
            </>
          )}
          <DateTime date={date} />
        </p>
        {changes.length > 0 && <ChangeList changes={changes} />}
        {note && (
          <p className="mt-1.5 text-xs whitespace-pre-wrap text-muted-foreground italic">
            “{note}”
          </p>
        )}
      </div>
    </li>
  );
}

function HistoryEntry<Event extends AssetHistoryEvent>({
  event,
  isLast,
  subject,
}: HistoryEntryProps<Event>) {
  const style = eventStyles[event.type];
  const about = subject(event, style);

  return (
    <TimelineItem
      icon={style.icon}
      tone={style.tone}
      title={
        <>
          <span className="font-medium">{style.label}</span>
          {about && <> {about}</>}
        </>
      }
      actor={event.actor}
      date={event.createdAt}
      changes={event.changes}
      note={event.note}
      isLast={isLast}
    />
  );
}

type HistoryProps<Event extends AssetHistoryEvent> = {
  // "History" by default, e.g. "Recent activity" on the dashboard.
  title?: string;
  // Newest first.
  events: Event[];
  subject: HistorySubject<Event>;
  // In place of the count, when the list is cut short.
  action?: ReactNode;
};

// A history card with its timeline of events, or a note when there are none.
export function History<Event extends AssetHistoryEvent>({
  title,
  events,
  subject,
  action,
}: HistoryProps<Event>) {
  return (
    <HistoryCard title={title} count={events.length} action={action}>
      {events.length === 0 ? (
        <p className="text-muted-foreground">No history yet.</p>
      ) : (
        <ol>
          {events.map((event, index) => (
            <HistoryEntry
              key={event.id}
              event={event}
              isLast={index === events.length - 1}
              subject={subject}
            />
          ))}
        </ol>
      )}
    </HistoryCard>
  );
}

// The person a checkout or checkin was for, e.g. "to Aysel Huseynova".
const assetEventSubject: HistorySubject<AssetHistoryEvent> = (event, style) =>
  style.targetPreposition &&
  event.targetUser && (
    <>
      {`${style.targetPreposition} `}
      <PersonLink person={event.targetUser} />
    </>
  );

type AssetHistoryProps = {
  assetId: number;
  // Only the newest events, e.g. on the scan page; all by default.
  limit?: number;
  title?: string;
  // In place of the count, e.g. a link to the full history.
  action?: ReactNode;
};

// What happened to the asset, newest first (from AssetEvent).
export async function AssetHistory({
  assetId,
  limit,
  title,
  action,
}: AssetHistoryProps) {
  const events = await listAssetHistory(assetId, limit);
  return (
    <History
      title={title}
      events={events}
      subject={assetEventSubject}
      action={action}
    />
  );
}

export function HistoryFallback({ title }: { title?: string }) {
  return (
    <HistoryCard title={title}>
      <p className="text-muted-foreground">Loading history…</p>
    </HistoryCard>
  );
}
