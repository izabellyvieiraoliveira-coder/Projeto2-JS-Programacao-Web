/* ==========================================================================
   1. CONFIGURAÇÃO E ESTADO GLOBAL DA APLICAÇÃO
   ========================================================================== */
const URL_BASE_API = "https://api.github.com/search/repositories";
const CHAVE_LOCAL_STORAGE = "favoritosGithub";

const estadoAplicacao = {
  termoAtual: "",
  linguagemAtual: "",
  ordenarAtual: "stars",
  ordemAtual: "desc",
  porPaginaAtual: 12,
  paginaAtual: 1,
  totalResultados: 0,
  ultimosResultados: []
};

/* ==========================================================================
   2. VALIDAÇÃO DE CAMPOS E MENSAGENS (CRITÉRIOS 4 E 5)
   ========================================================================== */
function validarTextoMinimo(valorBruto, nomeCampo) {
  const textoLimpo = valorBruto.trim();

  if (textoLimpo.length === 0) {
    return {
      valido: false,
      mensagem: `Digite um ${nomeCampo} para continuar.`
    };
  }

  if (textoLimpo.length < 3) {
    return {
      valido: false,
      mensagem: `Digite pelo menos 3 caracteres no campo de ${nomeCampo}.`
    };
  }

  return { valido: true, mensagem: "", valorLimpo: textoLimpo };
}

function exibirFeedbackCampo(inputElemento, elementoMensagem, valido, mensagem, ehSucesso = false) {
  elementoMensagem.textContent = mensagem;
  elementoMensagem.classList.toggle("mensagemSucesso", ehSucesso);

  if (!valido) {
    inputElemento.classList.add("campoInvalido");
    inputElemento.setAttribute("aria-invalid", "true");
  } else {
    inputElemento.classList.remove("campoInvalido");
    inputElemento.removeAttribute("aria-invalid");
  }
}

/* ==========================================================================
   3. PERSISTÊNCIA EM LOCALSTORAGE (FAVORITOS)
   ========================================================================== */
function lerFavoritos() {
  try {
    const dadosSalvos = localStorage.getItem(CHAVE_LOCAL_STORAGE);
    if (!dadosSalvos) return [];

    const listaConvertida = JSON.parse(dadosSalvos);
    return Array.isArray(listaConvertida) ? listaConvertida : [];
  } catch (erro) {
    console.error("Erro ao ler favoritos do localStorage:", erro);
    return [];
  }
}

function salvarFavoritos(listaFavoritos) {
  try {
    localStorage.setItem(CHAVE_LOCAL_STORAGE, JSON.stringify(listaFavoritos));
    atualizarContadorMenu();
  } catch (erro) {
    console.error("Erro ao gravar favoritos no localStorage:", erro);
    alert("Não foi possível salvar no armazenamento do navegador.");
  }
}

function verificarSeFavorito(idRepositorio) {
  const favoritos = lerFavoritos();
  return favoritos.some((item) => item.id === idRepositorio);
}

function alternarFavorito(repositorio) {
  const favoritos = lerFavoritos();
  const indiceExistente = favoritos.findIndex((item) => item.id === repositorio.id);

  if (indiceExistente !== -1) {
    favoritos.splice(indiceExistente, 1);
  } else {
    favoritos.push({
      id: repositorio.id,
      nome: repositorio.full_name || repositorio.nome,
      descricao: repositorio.description || repositorio.descricao || "Sem descrição informada.",
      estrelas: repositorio.stargazers_count ?? repositorio.estrelas ?? 0,
      forks: repositorio.forks_count ?? repositorio.forks ?? 0,
      linguagem: repositorio.language || repositorio.linguagem || "Não especificada",
      link: repositorio.html_url || repositorio.link,
      avatar: (repositorio.owner && repositorio.owner.avatar_url) || repositorio.avatar || "logoG.webp",
      atualizadoEm: repositorio.updated_at || repositorio.atualizadoEm || new Date().toISOString()
    });
  }

  salvarFavoritos(favoritos);
  renderizarListaFavoritos();

  if (estadoAplicacao.ultimosResultados.length > 0) {
    renderizarCartoesBusca(estadoAplicacao.ultimosResultados);
  }
}

function atualizarContadorMenu() {
  const total = lerFavoritos().length;
  ["contadorFavoritosMenu", "contadorFavoritosMobile", "contadorFavoritosGaveta"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = total;
  });
}

/* ==========================================================================
   4. ACESSO À GITHUB REST API (AJAX COM FETCH E URLSearchParams)
   ========================================================================== */
async function buscarRepositoriosNaApi() {
  const statusBusca = document.getElementById("statusBusca");
  const listaResultados = document.getElementById("listaResultados");
  const infoResultados = document.getElementById("infoResultados");
  const controlesPaginacao = document.getElementById("controlesPaginacao");

  statusBusca.innerHTML = "Carregando repositórios do GitHub...";
  listaResultados.innerHTML = "";
  infoResultados.textContent = "";
  controlesPaginacao.classList.add("oculto");

  let consultaCompleta = estadoAplicacao.termoAtual;
  if (estadoAplicacao.linguagemAtual) {
    consultaCompleta += ` language:${estadoAplicacao.linguagemAtual}`;
  }

  const parametros = new URLSearchParams({
    q: consultaCompleta,
    sort: estadoAplicacao.ordenarAtual,
    order: estadoAplicacao.ordemAtual,
    per_page: estadoAplicacao.porPaginaAtual,
    page: estadoAplicacao.paginaAtual
  });

  const urlFinal = `${URL_BASE_API}?${parametros.toString()}`;

  try {
    const resposta = await fetch(urlFinal, {
      headers: {
        Accept: "application/vnd.github+json"
      }
    });

    if (resposta.status === 403 || resposta.status === 429) {
      throw new Error("Limite de requisições da API do GitHub atingido (10 buscas/min). Aguarde 1 minuto e tente novamente.");
    }

    if (!resposta.ok) {
      throw new Error(`Erro na comunicação com a API (HTTP ${resposta.status}).`);
    }

    const dados = await resposta.json();
    estadoAplicacao.totalResultados = dados.total_count || 0;
    estadoAplicacao.ultimosResultados = dados.items || [];

    if (estadoAplicacao.ultimosResultados.length === 0) {
      statusBusca.textContent = "Nenhum repositório encontrado para os filtros informados.";
      return;
    }

    statusBusca.textContent = "";
    infoResultados.textContent = `Exibindo página ${estadoAplicacao.paginaAtual} de aproximadamente ${estadoAplicacao.totalResultados.toLocaleString("pt-BR")} repositórios encontrados.`;

    renderizarCartoesBusca(estadoAplicacao.ultimosResultados);
    atualizarPaginacao();
  } catch (erro) {
    console.error("Falha na busca:", erro);
    statusBusca.innerHTML = `
      <p>${erro.message || "Erro de rede ao consultar o GitHub."}</p>
      <button type="button" id="botaoTentarNovamente" class="botaoSecundario" style="margin-top: 12px;">
        Tentar novamente
      </button>
    `;

    const botaoTentar = document.getElementById("botaoTentarNovamente");
    if (botaoTentar) {
      botaoTentar.addEventListener("click", buscarRepositoriosNaApi);
    }
  }
}

/* ==========================================================================
   5. RENDERIZAÇÃO DOS CARTÕES E PAGINAÇÃO
   ========================================================================== */
function criarElementoCartao(repo, modoFavoritos = false) {
  const id = repo.id;
  const nome = repo.full_name || repo.nome;
  const descricao = repo.description || repo.descricao || "Sem descrição disponível.";
  const estrelas = repo.stargazers_count ?? repo.estrelas ?? 0;
  const forks = repo.forks_count ?? repo.forks ?? 0;
  const linguagem = repo.language || repo.linguagem || "N/A";
  const link = repo.html_url || repo.link;
  const avatar = (repo.owner && repo.owner.avatar_url) || repo.avatar || "logoG.webp";
  const dataAtualizacao = new Date(repo.updated_at || repo.atualizadoEm).toLocaleDateString("pt-BR");

  const ehFav = verificarSeFavorito(id);

  const cartao = document.createElement("article");
  cartao.className = "cartaoRepo";

  cartao.innerHTML = `
    <div>
      <div class="topoCartao">
        <img src="${avatar}" alt="Avatar de ${nome}" class="avatarDono" loading="lazy">
        <a href="${link}" target="_blank" rel="noopener noreferrer" class="nomeRepo">${nome}</a>
      </div>
      <p class="descricaoRepo">${descricao}</p>
    </div>

    <div>
      <div class="metadadosRepo">
        <span class="tagInfo">💻 ${linguagem}</span>
        <span class="tagInfo">⭐ ${Number(estrelas).toLocaleString("pt-BR")}</span>
        <span class="tagInfo">🍴 ${Number(forks).toLocaleString("pt-BR")}</span>
        <span class="tagInfo">🕒 ${dataAtualizacao}</span>
      </div>

      <div class="acoesCartao">
        <a href="${link}" target="_blank" rel="noopener noreferrer" class="linkExternoRepo">Abrir no GitHub ↗</a>
        <button type="button" class="botaoFavoritar ${ehFav ? "favoritado" : ""}">
          ${modoFavoritos ? "Remover" : ehFav ? "★ Favoritado" : "☆ Favoritar"}
        </button>
      </div>
    </div>
  `;

  const botaoAcao = cartao.querySelector(".botaoFavoritar");
  botaoAcao.addEventListener("click", () => alternarFavorito(repo));

  return cartao;
}

function renderizarCartoesBusca(listaRepos) {
  const container = document.getElementById("listaResultados");
  container.innerHTML = "";

  listaRepos.forEach((repo) => {
    container.appendChild(criarElementoCartao(repo, false));
  });
}

function atualizarPaginacao() {
  const controles = document.getElementById("controlesPaginacao");
  const textoPagina = document.getElementById("textoPaginaAtual");
  const botaoAnterior = document.getElementById("botaoPaginaAnterior");
  const botaoProxima = document.getElementById("botaoProximaPagina");

  const maxItensApi = Math.min(estadoAplicacao.totalResultados, 1000);
  const totalPaginas = Math.max(1, Math.ceil(maxItensApi / estadoAplicacao.porPaginaAtual));

  controles.classList.remove("oculto");
  textoPagina.textContent = `Página ${estadoAplicacao.paginaAtual} de ${totalPaginas}`;

  botaoAnterior.disabled = estadoAplicacao.paginaAtual <= 1;
  botaoProxima.disabled = estadoAplicacao.paginaAtual >= totalPaginas;
}

function renderizarListaFavoritos(filtroTexto = "") {
  const container = document.getElementById("listaFavoritos");
  const statusFavoritos = document.getElementById("statusFavoritos");
  const botaoLimpar = document.getElementById("botaoLimparFavoritos");

  const todosFavoritos = lerFavoritos();
  container.innerHTML = "";

  if (todosFavoritos.length === 0) {
    botaoLimpar.classList.add("oculto");
    statusFavoritos.innerHTML = `
      <p>Você ainda não salvou nenhum repositório nos favoritos.</p>
      <a href="#/busca" class="botaoSecundario" style="margin-top: 12px;">Buscar repositórios agora</a>
    `;
    return;
  }

  botaoLimpar.classList.remove("oculto");

  const filtrados = filtroTexto
    ? todosFavoritos.filter(
        (item) =>
          item.nome.toLowerCase().includes(filtroTexto.toLowerCase()) ||
          item.descricao.toLowerCase().includes(filtroTexto.toLowerCase()) ||
          item.linguagem.toLowerCase().includes(filtroTexto.toLowerCase())
      )
    : todosFavoritos;

  if (filtrados.length === 0) {
    statusFavoritos.textContent = `Nenhum favorito encontrado para "${filtroTexto}".`;
    return;
  }

  statusFavoritos.textContent = "";
  filtrados.forEach((fav) => {
    container.appendChild(criarElementoCartao(fav, true));
  });
}

/* ==========================================================================
   6. ROTEAMENTO SPA VIA HASH (#/inicio, #/busca, #/favoritos)
   ========================================================================== */
function navegarParaRota() {
  const hashAtual = window.location.hash || "#/inicio";

  const telas = {
    "#/inicio": document.getElementById("telaInicio"),
    "#/busca": document.getElementById("telaBusca"),
    "#/favoritos": document.getElementById("telaFavoritos")
  };

  Object.values(telas).forEach((secao) => secao.classList.add("oculto"));

  const telaAtiva = telas[hashAtual] || telas["#/inicio"];
  telaAtiva.classList.remove("oculto");

  document.querySelectorAll("nav a[data-rota]").forEach((link) => {
    const rotaLink = `#/${link.getAttribute("data-rota")}`;
    link.classList.toggle("rota-ativa", rotaLink === hashAtual);
  });

  if (hashAtual === "#/favoritos") {
    renderizarListaFavoritos();
  }

  const gavetaMobile = document.getElementById("menuGavetaMobile");
  if (gavetaMobile) gavetaMobile.classList.add("oculto");
}

/* ==========================================================================
   7. INICIALIZAÇÃO DE EVENTOS
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  atualizarContadorMenu();
  navegarParaRota();

  window.addEventListener("hashchange", navegarParaRota);

  // Botões de abrir busca (desktop e mobile)
  ["botaoAbrirBusca", "botaoBuscaMobile", "botaoBaixarGit"].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener("click", () => {
        window.location.hash = "#/busca";
        setTimeout(() => document.getElementById("campoTermoBusca").focus(), 50);
      });
    }
  });

  // Menu gaveta mobile
  const botaoMenuMobile = document.getElementById("botaoMenuMobile");
  const menuGavetaMobile = document.getElementById("menuGavetaMobile");
  if (botaoMenuMobile && menuGavetaMobile) {
    botaoMenuMobile.addEventListener("click", () => {
      const oculto = menuGavetaMobile.classList.toggle("oculto");
      botaoMenuMobile.setAttribute("aria-expanded", String(!oculto));
    });
  }

  // Validação do formulário de e-mail da tela inicial
  const formCadastroInicio = document.getElementById("campoDigitar");
  const campoEmail = document.getElementById("campoEmail");
  const mensagemErroEmail = document.getElementById("mensagemErroEmail");

  formCadastroInicio.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const resultado = validarTextoMinimo(campoEmail.value, "e-mail");

    if (!resultado.valido) {
      exibirFeedbackCampo(campoEmail, mensagemErroEmail, false, resultado.mensagem);
      return;
    }

    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regexEmail.test(resultado.valorLimpo)) {
      exibirFeedbackCampo(campoEmail, mensagemErroEmail, false, "Informe um formato de e-mail válido (ex.: nome@dominio.com).");
      return;
    }

    exibirFeedbackCampo(
      campoEmail,
      mensagemErroEmail,
      true,
      "E-mail validado! Abrindo busca de repositórios...",
      true
    );
    setTimeout(() => {
      window.location.hash = "#/busca";
    }, 700);
  });

  // Submissão do formulário de busca na API
  const formBusca = document.getElementById("formBusca");
  const campoTermoBusca = document.getElementById("campoTermoBusca");
  const mensagemErroBusca = document.getElementById("mensagemErroBusca");

  formBusca.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const validacao = validarTextoMinimo(campoTermoBusca.value, "termo de busca");

    if (!validacao.valido) {
      exibirFeedbackCampo(campoTermoBusca, mensagemErroBusca, false, validacao.mensagem);
      return;
    }

    exibirFeedbackCampo(campoTermoBusca, mensagemErroBusca, true, "");

    estadoAplicacao.termoAtual = validacao.valorLimpo;
    estadoAplicacao.linguagemAtual = document.getElementById("selectLinguagem").value;
    estadoAplicacao.ordenarAtual = document.getElementById("selectOrdenar").value;
    estadoAplicacao.ordemAtual = document.getElementById("selectOrdem").value;
    estadoAplicacao.porPaginaAtual = Number(document.getElementById("selectPorPagina").value);
    estadoAplicacao.paginaAtual = 1;

    buscarRepositoriosNaApi();
  });

  // Botões de paginação
  document.getElementById("botaoPaginaAnterior").addEventListener("click", () => {
    if (estadoAplicacao.paginaAtual > 1) {
      estadoAplicacao.paginaAtual -= 1;
      buscarRepositoriosNaApi();
    }
  });

  document.getElementById("botaoProximaPagina").addEventListener("click", () => {
    estadoAplicacao.paginaAtual += 1;
    buscarRepositoriosNaApi();
  });

  // Filtro dentro dos favoritos
  const formFiltroFavoritos = document.getElementById("formFiltroFavoritos");
  const campoFiltroFavoritos = document.getElementById("campoFiltroFavoritos");
  const mensagemErroFiltroFav = document.getElementById("mensagemErroFiltroFav");

  formFiltroFavoritos.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const validacao = validarTextoMinimo(campoFiltroFavoritos.value, "filtro");

    if (!validacao.valido) {
      exibirFeedbackCampo(campoFiltroFavoritos, mensagemErroFiltroFav, false, validacao.mensagem);
      return;
    }

    exibirFeedbackCampo(campoFiltroFavoritos, mensagemErroFiltroFav, true, "");
    renderizarListaFavoritos(validacao.valorLimpo);
  });

  document.getElementById("botaoResetarFiltroFav").addEventListener("click", () => {
    campoFiltroFavoritos.value = "";
    exibirFeedbackCampo(campoFiltroFavoritos, mensagemErroFiltroFav, true, "");
    renderizarListaFavoritos("");
  });

  // Limpar todos os favoritos
  document.getElementById("botaoLimparFavoritos").addEventListener("click", () => {
    if (confirm("Tem certeza que deseja remover todos os repositórios salvos?")) {
      salvarFavoritos([]);
      renderizarListaFavoritos();
    }
  });
});
