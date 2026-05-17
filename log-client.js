window.logAppUsage = async function (entry) {
  try {
    await fetch('/api/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry)
    });
  } catch (error) {
    console.warn('App usage log failed:', error);
  }
};

window.getPageGroup = function () {
  const params = new URLSearchParams(window.location.search);
  return params.get('group') || null;
};
