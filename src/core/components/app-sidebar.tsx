"use client"

import * as React from "react"
import {
  IconBox,
  IconCamera,
  IconCar,
  IconCash,
  IconDashboard,
  IconDatabase,
  IconFileAi,
  IconFileDescription,
  IconFileWord,
  IconFriends,
  IconHelp,
  IconLogout2,
  IconMoneybagPlus,
  IconReport,
  IconSettings,
} from "@tabler/icons-react"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { NavMain } from "./nav-main"
import { NavSecondary } from "./nav-secondary"
import { ModeToggle } from "@/components/ModeToggle"

const data = {
  user: {
    name: "shadcn",
    email: "m@example.com",
    avatar: "/avatars/shadcn.jpg",
  },
  navMain: [
    {
      title: "Genel Durum Raporu",
      url: "/main-reports",
      icon: IconReport,
    },
    {
      title: "Personeller",
      url: "/employees",
      icon: IconFriends,
    },
    {
      title: "Tedarikçiler",
      url: "/suppliers",
      icon: IconDashboard,
    },
    {
      title: "Stok",
      url: "/stock",
      icon: IconBox,
    },
    {
      title: "Müşteriler",
      url: "/customers",
      icon: IconDashboard,
    },
    {
      title: "Randevu İstekleri",
      url: "/bookings",
      icon: IconFriends,
    },
    {
      title: "Servisler",
      url: "/main-services",
      icon: IconSettings,
    },
    {
      title: "Kasalar",
      url: "/cash-accounts",
      icon: IconCash,
    },
    {
      title: "Cari Hareketler",
      url: "/account-transactions",
      icon: IconMoneybagPlus,
    },
  ],
  navClouds: [
    {
      title: "Capture",
      icon: IconCamera,
      isActive: true,
      url: "#",
      items: [
        {
          title: "Active Proposals",
          url: "#",
        },
        {
          title: "Archived",
          url: "#",
        },
      ],
    },
    {
      title: "Proposal",
      icon: IconFileDescription,
      url: "#",
      items: [
        {
          title: "Active Proposals",
          url: "#",
        },
        {
          title: "Archived",
          url: "#",
        },
      ],
    },
    {
      title: "Prompts",
      icon: IconFileAi,
      url: "#",
      items: [
        {
          title: "Active Proposals",
          url: "#",
        },
        {
          title: "Archived",
          url: "#",
        },
      ],
    },
  ],
  navSecondary: [
    {
      title: "Ayarlar",
      url: "/settings",
      icon: IconSettings,
    },
    {
      title: "Çıkış",
      url: "/logout",
      icon: IconLogout2,
    },
    {
      title: "Yardım",
      url: "#",
      icon: IconHelp,
    },
  ],
  documents: [
    {
      name: "Data Library",
      url: "#",
      icon: IconDatabase,
    },
    {
      name: "Reports",
      url: "#",
      icon: IconReport,
    },
    {
      name: "Word Assistant",
      url: "#",
      icon: IconFileWord,
    },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5"
            >
              <a href="#">
                <IconCar className="!size-5" />
                <span className="text-base font-semibold">Almula Araç Bakım/Servis</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <ModeToggle />
      </SidebarFooter>
    </Sidebar>
  )
}
