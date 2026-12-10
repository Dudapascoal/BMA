export function setRoute(page) {
  if (location.protocol === 'file:') {
    location.hash = page;
    return;
  }
  const url = new URL(location.href);
  url.hash = page;
  history.replaceState(null, '', url.href);
}
