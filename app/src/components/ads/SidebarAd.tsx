interface SidebarAdProps {
  className?: string;
  maxAds?: number;
}

/**
 * Commercial booking currently supports verified top/bottom placements only.
 * Do not show the legacy local mock ads in sidebars until a sidebar inventory
 * type and its server-side booking/approval path are implemented.
 */
export function SidebarAd(_props: SidebarAdProps) {
  return null;
}
