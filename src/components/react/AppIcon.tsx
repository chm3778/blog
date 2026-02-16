import type { ComponentType } from "react";
import type { LucideProps } from "lucide-react";
import {
  Search,
  Sun,
  Moon,
  ArrowRight,
  Terminal,
  LineChart,
  Building2,
  Braces,
  Globe,
  Server,
  Code2,
  Palette,
  Atom,
  Sparkles,
  FileText,
  Camera,
  Calculator,
  Cpu,
  Copy,
  Check,
  WrapText,
  Hash,
  Menu,
} from "lucide-react";
import type { AppIconName } from "../../lib/icons";

const iconMap: Record<AppIconName, ComponentType<LucideProps>> = {
  Search,
  Sun,
  Moon,
  ArrowRight,
  Terminal,
  LineChart,
  Building2,
  Braces,
  Globe,
  Server,
  Code2,
  Palette,
  Atom,
  Sparkles,
  FileText,
  Camera,
  Calculator,
  Cpu,
  Copy,
  Check,
  WrapText,
  Hash,
  Menu,
};

interface AppIconProps extends LucideProps {
  name: AppIconName;
}

export default function AppIcon({ name, ...props }: AppIconProps) {
  const Icon = iconMap[name];
  return <Icon {...props} />;
}
