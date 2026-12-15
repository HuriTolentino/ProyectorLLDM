export async function request(url, options) {
  if (url.startsWith('/api/project/') && typeof options?.body === 'string') {
    const autoBanner = document.getElementById('autoBanner')?.checked ?? true;
    options = { ...options, body: JSON.stringify({ ...JSON.parse(options.body), autoBanner }) };
  }
  const response = await window.fetch(url, options);
  if (!response.ok) {
    const body = await response.clone().json().catch(() => ({}));
    throw Object.assign(new Error(body.error || `No se pudo completar la solicitud (${response.status}).`), { status: response.status });
  }
  return response;
}
