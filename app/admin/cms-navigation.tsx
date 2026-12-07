"use client";
import { useState, type ReactNode } from "react";

export function CmsNavigation({children}: {children:ReactNode}) {
  const [expanded,setExpanded]=useState(false);
  return <div className="admin-nav-container"><button className="admin-nav-toggle" type="button" aria-expanded={expanded} aria-controls="cms-navigation" onClick={()=>setExpanded(value=>!value)}>{expanded?"Aizvērt CMS sadaļas":"CMS sadaļas"}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5" /></svg></button><nav className="admin-nav" id="cms-navigation" data-expanded={expanded} aria-label="CMS sadaļas">{children}</nav></div>;
}
