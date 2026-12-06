"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

interface SidebarContextValue {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  toggle: () => void;
}

const SidebarContext = createContext<SidebarContextValue>({
  collapsed: false,
  setCollapsed: () => {},
  toggle: () => {},
});

export function useDiscoverySidebar() {
  return useContext(SidebarContext);
}

export function DiscoveryShell({
  defaultCollapsed = false,
  children,
}: {
  defaultCollapsed?: boolean;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  return (
    <SidebarContext.Provider value={{ collapsed, setCollapsed, toggle: () => setCollapsed((c) => !c) }}>
      <div className={`discovery-layout${collapsed ? " discovery-layout-wide" : ""}`} data-sidebar-collapsed={collapsed ? "true" : "false"}>
        {children}
      </div>
    </SidebarContext.Provider>
  );
}
