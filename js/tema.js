// Mesmo botão e mesma chave do portfólio e do blog: o tema escolhido vale em todos os sites.
const raiz = document.documentElement, botao = document.getElementById('theme-toggle');
function rotulo() { const escuro = raiz.dataset.theme !== 'light'; botao.setAttribute('aria-label', escuro ? 'Ativar tema claro' : 'Ativar tema escuro'); botao.textContent = escuro ? '☀' : '☾'; }
botao.addEventListener('click', () => { raiz.dataset.theme = raiz.dataset.theme === 'light' ? 'dark' : 'light'; try { localStorage.setItem('tema-preferido', raiz.dataset.theme); } catch { /* modo privado */ } rotulo(); });
rotulo();
// No celular, o menu rola até o site atual.
const menu = document.querySelector('.site-header .nav-links'); menu.scrollLeft = menu.querySelector('[aria-current]').offsetLeft - 40;
