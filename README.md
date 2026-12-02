# Explorador de Repositórios GitHub (SPA)

Projeto prático desenvolvido para a disciplina **Programação Web Frontend (UTFPR)**, dando continuidade à interface do Projeto 1 com rotinas em JavaScript puro no lado cliente.

## Funcionalidades
- **SPA (Single Page Application):** Navegação entre *Plataforma (Início)*, *Explorar API* e *Favoritos* via hash routing (`#/inicio`, `#/busca`, `#/favoritos`) sem recarregamento de página.
- **Busca com parâmetros (AJAX/Fetch):** Consulta à **GitHub REST API** (`/search/repositories`) com filtros de termo, linguagem, critério de ordenação, ordem e paginação.
- **Favoritos persistentes:** Armazenamento local utilizando `localStorage` com prevenção de duplicatas e filtro interno.
- **Validação de entradas:** Verificação de campos vazios e mínimo de 3 caracteres com mensagens de acessibilidade (`aria-live`).

## Como executar
1. Extraia o arquivo `.zip`.
2. Abra o arquivo `index.html` diretamente em qualquer navegador moderno (não requer servidor ou instalação de dependências).

## Link da aplicação hospedada
- GitHub Pages: `https://izabellyvieiraoliveira-coder.github.io/Projeto-HTML-GITHUB-main/`
