import {
  ActivityIcon,
  BellIcon,
  CreditCardIcon,
  DatabaseIcon,
  HardDriveIcon,
  KeyRoundIcon,
  MailIcon,
  MonitorIcon,
  PaletteIcon,
  PlugIcon,
  RocketIcon,
  SparklesIcon,
  TimerIcon,
  WaypointsIcon,
} from "lucide-react";

import type { ModuleIcon as ModuleIconName } from "@/lib/guide/modules";

const ICONS: Record<ModuleIconName, React.ComponentType<{ className?: string }>> = {
  monitor: MonitorIcon,
  palette: PaletteIcon,
  database: DatabaseIcon,
  key: KeyRoundIcon,
  waypoints: WaypointsIcon,
  harddrive: HardDriveIcon,
  mail: MailIcon,
  creditcard: CreditCardIcon,
  bell: BellIcon,
  timer: TimerIcon,
  sparkles: SparklesIcon,
  activity: ActivityIcon,
  plug: PlugIcon,
  rocket: RocketIcon,
};

export function ModuleIcon({
  name,
  className,
}: {
  name: ModuleIconName;
  className?: string;
}) {
  const Icon = ICONS[name];
  return <Icon className={className} />;
}
