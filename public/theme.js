;(() => {
	try {
		const stored = localStorage.getItem('sef-theme')
		const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
		const theme = stored === 'dark' || stored === 'light' ? stored : prefersDark ? 'dark' : 'light'
		document.documentElement.classList.toggle('dark', theme === 'dark')
		document.documentElement.dataset.theme = theme
	} catch {}
})()
