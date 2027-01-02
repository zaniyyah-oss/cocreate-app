/** Only loaded by the daily Workspace card; never applied to Focus or library editors. */
export const DAILY_WORKSPACE_CSS = `
.daily-workspace{min-width:0;--dw-lavender:var(--workspace-label);--dw-pin:var(--accent-ink);}
html[data-mode="night"] .daily-workspace{--dw-pin:var(--accent);}
.daily-workspace .ws-badge{background:var(--dw-lavender);color:var(--accent-foreground);margin:0;}
.daily-workspace .ws-head{align-items:center;margin-bottom:12px;}
.ws-root.daily-workspace .ws-focus-btn{min-height:34px;width:auto;height:auto;padding:7px 10px;}
.ws-root.daily-workspace .ws-focus-btn .lbl{display:inline;}
.ws-root.daily-workspace .ws-focus-btn>.ico{display:none;}
.dw-tabs{display:flex;align-items:center;gap:24px;border-bottom:1px solid var(--border);margin-bottom:18px;min-width:0;}
.dw-tablist{display:flex;align-items:stretch;gap:24px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none;}
.dw-tab{display:flex;align-items:center;min-width:0;flex:0 0 auto;max-width:240px;border-bottom:2px solid transparent;}
.dw-tab:has(.dw-star){max-width:220px;}
.dw-tab.active{flex-shrink:0;max-width:none;border-color:var(--dw-lavender);}
.dw-tab.divider{position:relative;margin-left:24px;}
.dw-tab.divider::before{content:"";position:absolute;left:-24px;top:50%;transform:translateY(-50%);width:1px;height:18px;background:var(--border);}
.dw-tab>button{display:flex;align-items:center;gap:7px;background:none;border:none;color:var(--muted-foreground);padding:12px 0;font:inherit;font-size:12.5px;cursor:pointer;min-width:0;}
.dw-tab.active>button{color:var(--foreground);}
.dw-tab>button>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.dw-tab.active>button>span:last-child{overflow:visible;white-space:normal;overflow-wrap:anywhere;}
.dw-tab>.dw-close{flex:none;padding:8px;margin-left:4px;}
@media(hover:hover){.dw-tab:not(.active)>.dw-close{opacity:0;}.dw-tab:hover>.dw-close,.dw-tab:focus-within>.dw-close{opacity:1;}}
.dw-star{color:var(--dw-pin)!important;flex:none;background:none;border:none;font-size:17px;cursor:pointer;min-width:32px;min-height:32px;}
.dw-all,.dw-add{background:none;border:1px solid var(--border);border-radius:9px;color:var(--foreground);font:inherit;font-size:12px;padding:7px 10px;white-space:nowrap;cursor:pointer;}
.dw-picker{width:min(380px,calc(100vw - 24px));max-height:65vh;overflow-y:auto;background:var(--card);color:var(--foreground);padding:12px;}
.dw-picker h4{font:600 10px var(--font-heading);letter-spacing:.12em;text-transform:uppercase;color:var(--muted-foreground);margin:12px 4px 6px;}
.dw-pickrow{display:flex;align-items:center;gap:8px;border-radius:8px;}
.dw-pickrow:hover{background:var(--muted);}
.dw-pickrow>button:first-child{flex:1;min-width:0;display:flex;flex-direction:column;align-items:stretch;gap:3px;background:none;border:none;color:inherit;text-align:left;padding:10px 6px;cursor:pointer;}
.dw-pickrow strong,.dw-pickrow span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.dw-pickrow strong{font-size:13px;font-weight:500;}.dw-pickrow span{font-size:11px;color:var(--muted-foreground);}
.dw-add-menu{background:var(--card);color:var(--foreground);width:250px;display:flex;flex-direction:column;gap:2px;padding:8px;}
.dw-add-menu>button{font:inherit;font-size:13px;background:none;border:none;color:inherit;min-height:40px;text-align:left;padding:8px;border-radius:7px;cursor:pointer;}
.dw-add-menu>button.dw-rename{display:none;}@media(max-width:767px){.dw-add-menu>button.dw-rename{display:block;}}
.dw-add-menu>button:hover{background:var(--muted);}.dw-add-menu>span{color:var(--muted-foreground);font-size:11px;padding:8px;}
.dw-title-pick,.dw-title-close,.dw-pinned,.dw-add-mobile,.dw-rename{display:none;}
.daily-workspace .ws-titlerow{align-items:center;gap:6px;margin-bottom:4px;min-width:0;}
.ws-root.daily-workspace .ws-note-title{margin:0;flex:1;min-width:0;font-size:24px;font-weight:700;line-height:1.25;letter-spacing:-0.01em;}
.ws-root.daily-workspace .ws-more{display:none!important;}
.ws-root.daily-workspace .ws-props{position:static;z-index:auto;border:none;padding:0;margin:0 0 6px;min-height:0;}
.daily-workspace .ws-props>.ws-chiprow:empty,.daily-workspace .ws-props>.ws-tagrow:empty{display:none;}
.daily-workspace .ws-note-actions{margin-top:8px;}
.daily-workspace .dp-wrap.daily-pages{display:flex;align-items:flex-start;gap:20px;min-width:0;}
.daily-workspace .dp-daily-side{width:clamp(210px,26%,224px);flex:none;border-right:1px solid var(--border);padding:12px 16px 0 0;background:none;}
.daily-workspace .dp-daily-side.closed{width:auto;border-right:none;padding:6px 0 0 0;}
.daily-workspace .dp-head{font-size:13px;padding:0 10px 8px;text-transform:none;letter-spacing:0;}
.daily-workspace .dp-head-actions{display:inline-flex;align-items:center;gap:2px;}
.daily-workspace .dp-head button{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;padding:0;}
.daily-workspace .dp-head button:hover{background:var(--muted);}
.daily-workspace .dp-side-toggle{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;background:none;border:none;border-radius:8px;color:var(--foreground);opacity:0.78;cursor:pointer;padding:0;}
.daily-workspace .dp-side-toggle:hover{background:var(--muted);opacity:1;}
.daily-workspace .dp-tab{padding:0 4px 0 0;}
.daily-workspace .dp-tab.on{background:var(--muted);box-shadow:none;border:none;}
.daily-workspace .dp-tab button.dp-name{font-size:13.5px;font-weight:500;padding:8px 10px;min-height:40px;}
.daily-workspace .dp-tab.sub{margin-left:0;}
.daily-workspace .dp-daily-outline{border-top:1px solid var(--border);padding:10px 0;margin-top:10px;}
.daily-workspace .dp-toc{margin:0;border:none;}.daily-workspace .dp-toc button{font-size:14px;line-height:1.4;min-height:36px;padding:6px 0;white-space:normal;}
.daily-workspace .dp-addtab{display:none;}
.daily-workspace .dp-mobile-tabs{display:none;}
.daily-workspace .ws-editor-content{padding:4px 0;min-height:56px;}
.daily-workspace .ws-toolbar.dw-tools{position:sticky;top:calc(var(--de-pin-top,58px) + 60px);z-index:44;display:flex;flex-wrap:nowrap;gap:2px;border:none;border-radius:0;box-shadow:none;padding:4px 0;margin:0 0 6px;background:var(--card);min-width:0;}
.daily-workspace .dw-tools .ws-tb-dd{font-size:11.5px;padding:0 5px;}
.daily-workspace .dw-tools .ws-tb-btn{width:30px;height:32px;flex:none;}
.daily-workspace .dw-tools .dw-margin-slot{margin-left:auto;display:flex;min-width:0;}
.dw-margin-button{font:inherit;font-size:11px;white-space:nowrap;background:none;border:none;padding:8px 5px;color:var(--muted-foreground);cursor:pointer;}
.dw-margin-menu{display:flex;flex-direction:column;gap:6px;background:var(--card);color:var(--foreground);font-family:var(--font-body);width:250px;padding:12px;}
.dw-margin-menu .an-chips{display:flex;flex-direction:column;align-items:stretch;gap:4px;}
.dw-margin-menu button{min-height:36px;text-align:left;font-size:12px;}
.dw-margin-menu .an-chip{color:var(--foreground);background:none;border:none;padding:6px 8px;}
.dw-margin-menu .an-chip.on{background:var(--muted);border-radius:6px;}
.dw-margin-menu .an-dot{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:6px;}
.dw-margin-menu .dw-display{display:flex;gap:4px;border-top:1px solid var(--border);padding-top:8px;}
.dw-display button{flex:1;background:none;border:1px solid var(--border);border-radius:7px;color:inherit;font:inherit;font-size:11px;padding:5px;cursor:pointer;}
.dw-display button[aria-pressed=true]{background:var(--muted);}
.dw-more-menu{background:var(--card);color:var(--foreground);width:290px;max-height:60vh;overflow:auto;display:flex;flex-wrap:wrap;gap:5px;}
.dw-more-menu .dw-more-colors{flex-basis:100%;display:flex;gap:4px;align-items:center;flex-wrap:wrap;}
.dw-more-menu .dw-more-colors>span{font-size:11px;flex-basis:100%;color:var(--muted-foreground);}
.daily-workspace .an-grid{grid-template-columns:minmax(0,1fr) 220px;column-gap:20px;}
.daily-workspace .an-card{border:none!important;box-shadow:none!important;background:none!important;}
.daily-workspace .an-root{padding-bottom:0!important;}
html[data-mode="night"] .daily-workspace .ws-callout[data-tone="teal"]:not([data-callout-style="outline"]){background:var(--daily-teal-callout);border-color:transparent;color:var(--foreground);}
html[data-mode="night"] .daily-workspace .ws-editor-content .ws-callout[data-tone="teal"]:not([data-callout-style="outline"]) .ws-callout-body :is(p,li,h1,h2,h3,strong,em,u,s,a,span){color:var(--foreground)!important;}
.daily-workspace button:focus-visible{outline:2px solid var(--dw-lavender);outline-offset:2px;}
@media(max-width:767px){
.daily-workspace{padding:16px 12px;overflow-wrap:anywhere;}
.daily-workspace .ws-head{gap:8px;}.daily-workspace .ws-badge{font-size:10px;padding:5px 8px;}
.ws-root.daily-workspace .ws-focus-btn{width:44px;height:44px;justify-content:center;padding:0;}.ws-root.daily-workspace .ws-focus-btn .lbl{display:none;}.ws-root.daily-workspace .ws-focus-btn>.ico{display:block;}
.daily-workspace .ws-newbtn{padding:10px 12px;min-height:44px;font-size:12px;}
.dw-tabs{border:none;margin:0;}.dw-tabs>.dw-tablist{display:none;}.dw-tabs>.dw-all{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);}
.dw-pinned{display:flex;gap:12px;overflow-x:auto;scrollbar-width:none;margin-bottom:10px;}
.dw-pinned button{display:flex;align-items:center;gap:4px;flex:none;background:none;border:none;color:var(--foreground);min-height:44px;font:inherit;font-size:12px;max-width:200px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}
.ws-root.daily-workspace .ws-note-title{display:none;}.ws-root.daily-workspace .ws-note-title.dw-edit-title{display:block;font-size:22px;font-weight:700;line-height:1.25;}.dw-add-menu .dw-rename{display:block;}.dw-title-pick{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:1;min-width:0;background:none;border:none;color:var(--foreground);text-align:left;font:700 22px/1.25 var(--font-heading);padding:0;min-height:44px;overflow-wrap:anywhere;}
.dw-title-close{display:block;width:44px;min-height:44px;flex:none;background:none;border:none;font-size:21px;color:var(--muted-foreground);}
.daily-workspace .dw-star{width:44px;min-height:44px;}.dw-add{min-width:44px;min-height:44px;padding:0;font-size:20px;border:none;}.dw-add-desktop{display:none;}.dw-add-mobile{display:inline;}
.daily-workspace .dp-wrap.daily-pages{display:block;}.daily-workspace .dp-daily-side{display:none;}
.daily-workspace .dp-mobile-tabs{display:block;margin:6px 0 8px;border-top:1px solid var(--border);border-bottom:1px solid var(--border);}
.daily-workspace .dp-mobile-tabs>button{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;background:none;border:none;color:var(--foreground);font:inherit;font-size:12px;padding:4px 0;}
.daily-workspace .dp-mobile-tree{padding:8px 0;}.daily-workspace .dp-mobile-tree button{min-height:44px;}.daily-workspace .dp-mobile-tree .dp-head button{min-width:40px;height:40px;}
.daily-workspace .ws-toolbar.dw-tools{top:calc(var(--de-pin-top,58px) + 60px);gap:0;width:100%;}
.daily-workspace .dw-tools .ws-tb-btn{width:44px;height:44px;}.daily-workspace .dw-tools .ws-tb-dd{height:44px;min-width:44px;justify-content:center;padding:0 4px;}.daily-workspace .dw-desktop-tool{display:none;}.daily-workspace .dw-insert-label{display:none;}
.daily-workspace .dw-margin-button{min-height:44px;padding:4px 0;}.daily-workspace .dw-margin-slot{margin-left:auto;}
.daily-workspace .ws-editor-content{font-size:16px;padding-top:0;}
.dw-picker button,.dw-margin-menu button{min-height:44px;}
}
`;
