(() => {
  const source = new URL(location.href);
  const tracking = source.pathname.startsWith('/seguimiento/');
  const target = new URL(tracking ? 'https://seguimiento.dorapp.com.ar/seguimiento/' : 'https://app.dorapp.com.ar/gestion/');
  if (tracking) {
    if (/^#[a-zA-Z0-9_-]{1,256}$/.test(source.hash)) target.hash = source.hash;
  } else {
    for (const key of ['catalogo','orden','reservar','recuperar']) {
      if (source.searchParams.has(key)) {
        target.searchParams.set(key,source.searchParams.get(key));
        break;
      }
    }
  }
  location.replace(target.href);
})();