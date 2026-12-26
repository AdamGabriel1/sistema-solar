# Sistema solar de repositórios

Portfólio 3D que transforma os repositórios públicos de `AdamGabriel1` em planetas. HTML, CSS e JavaScript puro, com Three.js 0.188.0 e GSAP 3.15.1 via CDN. Não há build.

## Rodar localmente

Módulos ES não abrem por `file://`, então é preciso um servidor. Na pasta do projeto:

```bash
python3 -m http.server 8000
```

Abra <http://localhost:8000>. Para ver no celular, na mesma rede, use `http://IP-DO-COMPUTADOR:8000`.

## Estrutura

```
index.html            página e versões das bibliotecas (import map)
css/estilo.css        visual e responsividade
js/config.js          usuário, cores por linguagem e troca por .glb
js/dados.js           API do GitHub, cache e dados de reserva
js/reserva.js         cópia dos repositórios para quando a API falha
js/sistema.js         tamanho, órbita, busca e filtro (sem 3D)
js/shaders.js         superfície dos planetas e do sol
js/cena.js            Three.js: planetas, câmera, mouse e toque
js/principal.js       interface, teclado e inicialização
modelos/              coloque aqui os seus .glb (opcional)
testes/               testes das regras e dos dados
```

## O que cada coisa significa

| No sistema solar | No GitHub |
|---|---|
| Tamanho do planeta | Tamanho do repositório, em escala comprimida |
| Cor | Linguagem principal; repositórios da OFS formam uma categoria própria |
| Distância do sol | Data do último push: quanto mais recente, mais perto |
| Mesma órbita | Push no mesmo dia, no fuso de quem visita |
| Anel | O repositório tem um site cadastrado |

Com mais de 10 datas diferentes, as mais próximas entre si dividem a mesma órbita.

A data usada é `pushed_at`, e não `updated_at`, porque a segunda também muda quando alguém dá uma estrela ou edita a descrição.

## Controles

| Ação | Mouse | Toque | Teclado (com a cena em foco) |
|---|---|---|---|
| Girar | Arrastar | Um dedo | |
| Zoom | Roda | Pinça | `+` e `-` |
| Abrir planeta | Clique | Toque | `←` e `→` |
| Voltar | Visão geral | Visão geral | `Esc` |
| Pausar órbitas | Botão | Botão | `Espaço` |
| Buscar | Campo | Campo | `/` |

Com "reduzir movimento" ligado no sistema, as órbitas começam paradas e a câmera muda sem animação.

## Dados

1. Cache local com menos de 1 hora.
2. API do GitHub.
3. Cache antigo, se a API falhar.
4. `js/reserva.js`, se também não houver cache.

O rodapé diz qual fonte está em uso. A API pública aceita 60 pedidos por hora por IP, sem token. Não coloque um token no código: qualquer visitante conseguiria ler.

## Trocar planetas por modelos .glb

Coloque o arquivo em `modelos/` e edite `MODELOS` em `js/config.js`:

```js
export const MODELOS = {
  minidb: 'modelos/minidb.glb',
  sol: 'modelos/sol.glb',
};
```

O modelo é centralizado e ajustado ao raio do planeta. Se não carregar, a geometria gerada continua no lugar. Prefira arquivos com menos de 1 MB e sem compressão Draco, que exigiria um decodificador extra.

## Testar cada etapa

| Etapa | Como verificar |
|---|---|
| Regras e dados | `node --test` (Node 22 ou mais novo, sem instalar nada) |
| Cache | Recarregue: o rodapé passa a dizer "salvos há…" |
| Reserva | No DevTools, bloqueie `api.github.com`, limpe o armazenamento e recarregue |
| Sem 3D | Bloqueie `cdn.jsdelivr.net`: a página vira uma lista |
| Movimento reduzido | DevTools, Rendering, `prefers-reduced-motion: reduce` |

## Publicar

**GitHub Pages**

```bash
git init -b main
git add .
git commit -m "Portfólio em sistema solar"
gh repo create sistema-solar --public --source=. --push
```

No repositório, abra Settings, Pages, escolha "Deploy from a branch", `main` e `/ (root)`. O endereço será `https://adamgabriel1.github.io/sistema-solar/`.

**Vercel ou Netlify:** importe o repositório, sem comando de build, com a raiz como pasta de saída.

## Visual

Visual: `css/tokens.css`, `components.css` e `tema.css` são cópias do design system do [portfolio](https://github.com/AdamGabriel1/portfolio) usadas no blog. Só `css/estilo.css` é deste site. O tema claro muda a interface; o espaço continua escuro.

## Licença

MIT. Veja [LICENSE](LICENSE).
