// Native popovers handle outside clicks, focus restoration and Escape.
export function more(actions, description, text = 'Más') {
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'more-trigger';
  trigger.textContent = text + ' ▾';
  trigger.setAttribute('aria-label', description);
  const menu = document.createElement('div');
  menu.className = 'more-actions';
  menu.popover = 'auto';
  menu.append(...actions);
  menu.addEventListener('beforetoggle',e=>{
    if (e.newState==='open') menu.style.visibility='hidden';
  });
  trigger.popoverTargetElement = menu;
  menu.addEventListener('click', e => { if (e.target.closest('button')) menu.hidePopover(); });
  menu.addEventListener('toggle', e => {
    if (e.newState !== 'open') return;
    const rect = trigger.getBoundingClientRect();
    const top = rect.bottom + 6 + menu.offsetHeight <= innerHeight
      ? rect.bottom + 6 : Math.max(6, rect.top - menu.offsetHeight - 6);
    menu.style.visibility = 'visible';
    menu.style.top = top + 'px';
    menu.style.left = Math.max(6, Math.min(innerWidth-menu.offsetWidth-6,rect.right-menu.offsetWidth)) + 'px';
  });
  const group = document.createElement('div');
  group.className = 'more-group';
  group.append(trigger,menu);
  return group;
}
