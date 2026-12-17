import { RefreshButton } from "@/components/admin/refresh-button";

import { Campanella } from "../../agenzia/Campanella";
import { MenuPersona } from "../../agenzia/MenuPersona";
import { ModoRiservato } from "../../agenzia/ModoRiservato";

/**
 * Agency header. Review R044 (23/11/2026): the person's menu keeps only Profile and Log out; the Atomic CRM pages
 * (users, settings, JSON import, changelog) are not part of the agency dashboard. Plan v5 block 15: the same menu
 * (Profilo, Cambia password, Esci) on the computer and on the phone (MenuPersona).
 */
const Header = () => (
  // plan v5 block 2: the logo moved to the side menu, the header keeps the bell, the refresh and the person
  <header className="sticky top-0 z-40 h-16 bg-white border-b border-border print:hidden">
    <div className="h-full px-7 flex items-center justify-end gap-1">
      {/* 17/12/2026: eye button, hides amounts and names when the dashboard is shown to others */}
      <ModoRiservato />
      <Campanella />
      <RefreshButton />
      <MenuPersona profilo="/profile" className="ml-2" />
    </div>
  </header>
);

export default Header;
