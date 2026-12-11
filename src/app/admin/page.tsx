"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  LogOut,
  Package,
  Search,
  ShieldCheck,
  Shirt,
  X,
} from "lucide-react";
import type { Produto } from "@/lib/getProducts";

type StatusFiltro = "todos" | "ativos" | "inativos";
type EstoqueFiltro = "todos" | "com" | "zerado" | "baixo";
type ProdutoAdmin = Produto & { planilha: string };

const LIMITE_ESTOQUE_BAIXO = 5;
const CATEGORIAS: { valor: Produto["categoria"]; nome: string }[] = [
  { valor: "torcedor", nome: "Torcedor" },
  { valor: "jogador", nome: "Jogador" },
  { valor: "retro", nome: "Retrô" },
  { valor: "infantil", nome: "Infantil" },
];

async function respostaJson<T>(response: Response): Promise<T> {
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Não foi possível concluir a solicitação.");
  return data;
}

function formatarPreco(preco: number) {
  return preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function AdminPage() {
  const [verificandoSessao, setVerificandoSessao] = useState(true);
  const [autenticado, setAutenticado] = useState(false);
  const [senha, setSenha] = useState("");
  const [produtos, setProdutos] = useState<ProdutoAdmin[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [inativandoTodas, setInativandoTodas] = useState(false);
  const [busca, setBusca] = useState("");
  const [planilhaFiltro, setPlanilhaFiltro] = useState("todas");
  const [statusFiltro, setStatusFiltro] = useState<StatusFiltro>("todos");
  const [timeFiltro, setTimeFiltro] = useState("todos");
  const [ligaFiltro, setLigaFiltro] = useState("todas");
  const [categoriaFiltro, setCategoriaFiltro] = useState("todas");
  const [estoqueFiltro, setEstoqueFiltro] = useState<EstoqueFiltro>("todos");
  const [quantidades, setQuantidades] = useState<Record<string, string>>({});
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const carregarProdutos = useCallback(async () => {
    setCarregando(true);
    setErro("");
    try {
      const response = await fetch("/api/admin/produtos", { cache: "no-store" });
      const data = await respostaJson<ProdutoAdmin[]>(response);
      setProdutos(data);
      setQuantidades({});
      setPrecos({});
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível carregar o estoque.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    let cancelado = false;
    fetch("/api/admin/sessao", { cache: "no-store" })
      .then((response) => respostaJson<{ authenticated: boolean }>(response))
      .then(({ authenticated }) => {
        if (cancelado) return;
        setAutenticado(authenticated);
        if (authenticated) void carregarProdutos();
      })
      .catch(() => {
        if (!cancelado) setErro("Não foi possível verificar seu acesso. Atualize a página e tente novamente.");
      })
      .finally(() => {
        if (!cancelado) setVerificandoSessao(false);
      });

    return () => {
      cancelado = true;
    };
  }, [carregarProdutos]);

  const resumo = useMemo(() => ({
    modelos: produtos.length,
    ativos: produtos.filter((produto) => produto.ativo).length,
    unidades: produtos.reduce((total, produto) => total + produto.totalEstoque, 0),
    estoqueBaixo: produtos.filter((produto) => produto.totalEstoque <= LIMITE_ESTOQUE_BAIXO).length,
  }), [produtos]);

  const filtrosDisponiveis = useMemo(() => ({
    planilhas: Array.from(new Set(produtos.map((produto) => produto.planilha.trim()).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, "pt-BR")),
    times: Array.from(new Set(produtos.map((produto) => produto.time.trim()).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, "pt-BR")),
    ligas: Array.from(new Set(produtos.map((produto) => produto.liga.trim()).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, "pt-BR")),
  }), [produtos]);

  const produtosFiltrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return produtos.filter((produto) => {
      const combinaBusca = !termo ||
        produto.nome.toLocaleLowerCase("pt-BR").includes(termo) ||
        produto.time.toLocaleLowerCase("pt-BR").includes(termo) ||
        produto.liga.toLocaleLowerCase("pt-BR").includes(termo);
      const combinaPlanilha = planilhaFiltro === "todas" || produto.planilha === planilhaFiltro;
      const combinaStatus =
        statusFiltro === "todos" ||
        (statusFiltro === "ativos" && produto.ativo) ||
        (statusFiltro === "inativos" && !produto.ativo);
      const combinaTime = timeFiltro === "todos" || produto.time.trim() === timeFiltro;
      const combinaLiga = ligaFiltro === "todas" || produto.liga.trim() === ligaFiltro;
      const combinaCategoria = categoriaFiltro === "todas" || produto.categoria === categoriaFiltro;
      const combinaEstoque =
        estoqueFiltro === "todos" ||
        (estoqueFiltro === "com" && produto.totalEstoque > 0) ||
        (estoqueFiltro === "zerado" && produto.totalEstoque === 0) ||
        (estoqueFiltro === "baixo" && produto.totalEstoque <= LIMITE_ESTOQUE_BAIXO);
      return combinaBusca && combinaPlanilha && combinaStatus && combinaTime && combinaLiga && combinaCategoria && combinaEstoque;
    });
  }, [busca, produtos, planilhaFiltro, statusFiltro, timeFiltro, ligaFiltro, categoriaFiltro, estoqueFiltro]);

  async function entrar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro("");
    setSucesso("");
    try {
      await respostaJson(await fetch("/api/admin/sessao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: senha }),
      }));
      setAutenticado(true);
      setSenha("");
      await carregarProdutos();
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível entrar.");
    }
  }

  async function sair() {
    await fetch("/api/admin/sessao", { method: "DELETE" });
    setAutenticado(false);
    setProdutos([]);
    setErro("");
    setSucesso("");
  }

  async function inativarTodas() {
    const confirmado = window.confirm(
      "Inativar todas as camisas ativas da planilha? Elas sairão do catálogo público, mas o estoque será mantido. A ação vale para todos os produtos, mesmo fora dos filtros."
    );
    if (!confirmado) return;

    setInativandoTodas(true);
    setErro("");
    setSucesso("");
    try {
      const response = await fetch("/api/admin/produtos/inativar-todos", { method: "POST" });
      const result = await respostaJson<{ inativadas: number }>(response);
      await carregarProdutos();
      setSucesso(`${result.inativadas} camisas inativadas.`);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível inativar as camisas.");
    } finally {
      setInativandoTodas(false);
    }
  }

  async function atualizar(payload: {
    productId: string;
    action: "stock" | "active" | "price";
    size?: string;
    quantity?: number;
    active?: boolean;
    price?: number;
  }, chave: string) {
    setSalvando(chave);
    setErro("");
    setSucesso("");
    try {
      await respostaJson(await fetch("/api/admin/produtos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }));
      await carregarProdutos();
      const mensagem = payload.action === "stock"
        ? "Estoque atualizado na planilha."
        : payload.action === "price"
          ? "Preço atualizado na planilha."
          : "Status da camisa atualizado.";
      setSucesso(mensagem);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível salvar a alteração.");
    } finally {
      setSalvando(null);
    }
  }

  if (verificandoSessao) {
    return (
      <main className="min-h-[65vh] flex items-center justify-center px-4">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#737373]">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#D10000] border-t-transparent" />
          Verificando acesso...
        </div>
      </main>
    );
  }

  if (!autenticado) {
    return (
      <main className="min-h-[70vh] bg-[#F4F4F4] px-4 py-12 sm:py-20 flex items-center justify-center">
        <section className="w-full max-w-md rounded-3xl border border-[#E5E5E5] bg-white p-7 shadow-xl sm:p-9">
          <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0A0A0A] text-white">
            <ShieldCheck size={27} aria-hidden="true" />
          </div>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#D10000]">IF Moda Esportiva · gestão</p>
          <h1 className="font-athletic mt-2 text-4xl uppercase tracking-wide text-[#0A0A0A]">Área do administrador</h1>
          <p className="mt-2 text-sm leading-6 text-[#737373]">
            Entre para consultar e atualizar o estoque das camisas.
          </p>

          <form onSubmit={entrar} className="mt-7 space-y-4">
            <label htmlFor="admin-password" className="block text-xs font-bold uppercase tracking-wider text-[#404040]">
              Senha de acesso
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={senha}
              onChange={(event) => setSenha(event.target.value)}
              className="w-full rounded-xl border border-[#D4D4D4] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#0A0A0A] focus:ring-4 focus:ring-black/5"
              placeholder="Digite sua senha"
            />
            {erro && <p role="alert" className="text-sm font-medium text-[#B00000]">{erro}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-[#D10000] px-4 py-3 text-xs font-black uppercase tracking-[0.16em] text-white transition hover:bg-[#A90000] disabled:opacity-60"
            >
              Entrar no painel
            </button>
          </form>
          <p className="mt-5 text-center text-xs text-[#737373]">
            Acesso restrito ao responsável pela loja.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F4F4F4] pb-16">
      <div className="bg-[#0A0A0A] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] sm:text-xs">
            <ShieldCheck size={16} className="text-[#D10000]" aria-hidden="true" />
            Painel seguro · IF Moda Esportiva
          </div>
          <button
            type="button"
            onClick={sair}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-white/75 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut size={15} aria-hidden="true" />
            Sair
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-7 px-4 py-7 sm:px-6 sm:py-10">
        <header className="flex flex-col justify-between gap-5 border-b border-[#D9D9D9] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-[#D10000]">Estoque da loja</p>
            <h1 className="font-athletic mt-1 text-5xl uppercase tracking-wide text-[#0A0A0A] sm:text-6xl">Administração</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#737373]">
              Veja o estoque, ajuste preços e atualize o catálogo direto da planilha.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={inativarTodas}
              disabled={resumo.ativos === 0 || inativandoTodas || carregando}
              className="inline-flex w-fit items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#B00000] transition hover:bg-red-100 disabled:opacity-50"
            >
              <X size={15} aria-hidden="true" />
              {inativandoTodas ? "Inativando..." : "Inativar todas"}
            </button>
            <button
              type="button"
              onClick={() => void carregarProdutos()}
              disabled={carregando || inativandoTodas}
              className="inline-flex w-fit items-center gap-2 rounded-xl border border-[#D4D4D4] bg-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#262626] transition hover:border-[#0A0A0A] disabled:opacity-50"
            >
              <Package size={15} aria-hidden="true" />
              Atualizar lista
            </button>
          </div>
        </header>

        <section aria-label="Resumo do estoque" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <ResumoCard label="Modelos cadastrados" valor={resumo.modelos} icone={<Shirt size={19} />} />
          <ResumoCard label="Camisas ativas" valor={resumo.ativos} icone={<Check size={19} />} />
          <ResumoCard label="Unidades em estoque" valor={resumo.unidades} icone={<Package size={19} />} />
          <ResumoCard label="Estoque baixo (até 5)" valor={resumo.estoqueBaixo} destaque icone={<AlertCircle size={19} />} />
        </section>

        {(erro || sucesso) && (
          <div
            role={erro ? "alert" : "status"}
            className={`flex items-start justify-between gap-4 rounded-xl border px-4 py-3 text-sm ${
              erro ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"
            }`}
          >
            <span>{erro || sucesso}</span>
            <button
              type="button"
              aria-label="Fechar aviso"
              onClick={() => { setErro(""); setSucesso(""); }}
              className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <section className="space-y-4">
          <div className="relative w-full">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737373]" aria-hidden="true" />
            <input
              type="search"
              aria-label="Buscar camisa ou time"
              placeholder="Buscar camisa ou time..."
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              className="w-full rounded-xl border border-[#D4D4D4] bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#0A0A0A] focus:ring-4 focus:ring-black/5"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <label className="sr-only" htmlFor="sheet-filter">Filtrar por planilha</label>
            <select
              id="sheet-filter"
              value={planilhaFiltro}
              onChange={(event) => setPlanilhaFiltro(event.target.value)}
              className="w-full rounded-xl border border-[#D4D4D4] bg-white px-3 py-3 text-xs font-semibold text-[#262626] outline-none focus:border-[#0A0A0A]"
            >
              <option value="todas">Todas as planilhas</option>
              {filtrosDisponiveis.planilhas.map((planilha) => <option key={planilha} value={planilha}>{planilha}</option>)}
            </select>

            <label className="sr-only" htmlFor="status-filter">Filtrar por status</label>
            <select
              id="status-filter"
              value={statusFiltro}
              onChange={(event) => setStatusFiltro(event.target.value as StatusFiltro)}
              className="w-full rounded-xl border border-[#D4D4D4] bg-white px-3 py-3 text-xs font-semibold text-[#262626] outline-none focus:border-[#0A0A0A]"
            >
              <option value="todos">Todos os status</option>
              <option value="ativos">Ativos na loja</option>
              <option value="inativos">Inativos</option>
            </select>

            <label className="sr-only" htmlFor="team-filter">Filtrar por time</label>
            <select
              id="team-filter"
              value={timeFiltro}
              onChange={(event) => setTimeFiltro(event.target.value)}
              className="w-full rounded-xl border border-[#D4D4D4] bg-white px-3 py-3 text-xs font-semibold text-[#262626] outline-none focus:border-[#0A0A0A]"
            >
              <option value="todos">Todos os times</option>
              {filtrosDisponiveis.times.map((time) => <option key={time} value={time}>{time}</option>)}
            </select>

            <label className="sr-only" htmlFor="league-filter">Filtrar por liga</label>
            <select
              id="league-filter"
              value={ligaFiltro}
              onChange={(event) => setLigaFiltro(event.target.value)}
              className="w-full rounded-xl border border-[#D4D4D4] bg-white px-3 py-3 text-xs font-semibold text-[#262626] outline-none focus:border-[#0A0A0A]"
            >
              <option value="todas">Todas as ligas</option>
              {filtrosDisponiveis.ligas.map((liga) => <option key={liga} value={liga}>{liga}</option>)}
            </select>

            <label className="sr-only" htmlFor="category-filter">Filtrar por categoria</label>
            <select
              id="category-filter"
              value={categoriaFiltro}
              onChange={(event) => setCategoriaFiltro(event.target.value)}
              className="w-full rounded-xl border border-[#D4D4D4] bg-white px-3 py-3 text-xs font-semibold text-[#262626] outline-none focus:border-[#0A0A0A]"
            >
              <option value="todas">Todas as categorias</option>
              {CATEGORIAS.map((categoria) => (
                <option key={categoria.valor} value={categoria.valor}>{categoria.nome}</option>
              ))}
            </select>

            <label className="sr-only" htmlFor="stock-filter">Filtrar por quantidade em estoque</label>
            <select
              id="stock-filter"
              value={estoqueFiltro}
              onChange={(event) => setEstoqueFiltro(event.target.value as EstoqueFiltro)}
              className="w-full rounded-xl border border-[#D4D4D4] bg-white px-3 py-3 text-xs font-semibold text-[#262626] outline-none focus:border-[#0A0A0A]"
            >
              <option value="todos">Qualquer estoque</option>
              <option value="com">Com estoque</option>
              <option value="zerado">Estoque zerado</option>
              <option value="baixo">Estoque baixo (até 5)</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-xs text-[#737373]">
            <span>{produtosFiltrados.length} {produtosFiltrados.length === 1 ? "camisa" : "camisas"}</span>
            {carregando && <span className="font-semibold">Sincronizando...</span>}
          </div>

          {produtosFiltrados.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#C7C7C7] bg-white px-5 py-14 text-center">
              <p className="font-athletic text-2xl uppercase text-[#0A0A0A]">Nenhuma camisa encontrada</p>
              <p className="mt-1 text-sm text-[#737373]">Tente mudar a busca ou o filtro selecionado.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {produtosFiltrados.map((produto) => {
                const precoEditado = precos[produto.id] ?? String(produto.preco);
                const precoNumerico = Number(precoEditado.replace(",", "."));
                const precoValido = Number.isFinite(precoNumerico) && precoNumerico > 0 && precoNumerico <= 1000000;

                return (
                <article key={produto.id} className="overflow-hidden rounded-2xl border border-[#E1E1E1] bg-white shadow-sm">
                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className="flex h-[76px] w-[64px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F4F4F4]">
                        <Image
                          src={produto.imagens[0] || "/placeholder-shirt.svg"}
                          alt=""
                          width={64}
                          height={76}
                          unoptimized
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${
                            produto.ativo ? "bg-green-50 text-green-700" : "bg-[#EEEEEE] text-[#666666]"
                          }`}>
                            {produto.ativo ? "Ativa" : "Inativa"}
                          </span>
                          {produto.totalEstoque <= LIMITE_ESTOQUE_BAIXO && (
                            <span className="rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#B00000]">
                              Estoque baixo
                            </span>
                          )}
                        </div>
                        <h2 className="mt-2 text-sm font-extrabold leading-5 text-[#0A0A0A] sm:text-base">{produto.nome}</h2>
                        <p className="mt-1 text-xs text-[#737373]">{produto.time} · {produto.liga || produto.categoria}</p>
                        <p className="mt-1 text-xs font-bold text-[#404040]">
                          {formatarPreco(produto.preco)}{produto.preco_promocional ? ` · Promoção ${formatarPreco(produto.preco_promocional)}` : ""} · {produto.totalEstoque} un.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void atualizar({
                        productId: produto.id,
                        action: "active",
                        active: !produto.ativo,
                      }, produto.id)}
                      disabled={salvando === produto.id}
                      className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border px-3 text-[11px] font-black uppercase tracking-wider transition disabled:opacity-50 sm:mt-1 ${
                        produto.ativo
                          ? "border-[#D4D4D4] text-[#404040] hover:border-red-300 hover:bg-red-50 hover:text-[#B00000]"
                          : "border-[#D10000] bg-[#D10000] text-white hover:bg-[#A90000]"
                      }`}
                    >
                      {produto.ativo ? <X size={14} /> : <Check size={14} />}
                      {produto.ativo ? "Inativar" : "Ativar"}
                    </button>
                  </div>

                  <div className="border-t border-[#EEEEEE] bg-[#FCFCFC] px-4 py-4 sm:px-5">
                    <h3 className="mb-3 text-[10px] font-black uppercase tracking-[0.16em] text-[#737373]">
                      Preço da camisa
                    </h3>
                    <p className="mb-3 text-xs text-[#737373]">Digite o valor em reais; pode usar vírgula ou ponto nos centavos.</p>
                    <div className="mb-5 flex max-w-sm gap-2">
                      <label className="sr-only" htmlFor={`price-${produto.id}`}>Preço de {produto.nome}</label>
                      <input
                        id={`price-${produto.id}`}
                        type="text"
                        inputMode="decimal"
                        aria-label={`Preço de ${produto.nome}`}
                        disabled={salvando === produto.id}
                        value={precoEditado}
                        onChange={(event) => setPrecos((current) => ({ ...current, [produto.id]: event.target.value }))}
                        className="min-w-0 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-[#0A0A0A]"
                      />
                      <button
                        type="button"
                        aria-label={`Salvar preço de ${produto.nome}`}
                        title="Salvar preço"
                        disabled={salvando === produto.id || !precoValido || precoNumerico === produto.preco}
                        onClick={() => void atualizar({
                          productId: produto.id,
                          action: "price",
                          price: precoNumerico,
                        }, produto.id)}
                        className="inline-flex h-10 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0A] text-white transition hover:bg-[#D10000] disabled:opacity-40"
                      >
                        <Check size={16} aria-hidden="true" />
                      </button>
                    </div>

                    <h3 className="mb-3 text-[10px] font-black uppercase tracking-[0.16em] text-[#737373]">
                      Estoque por tamanho
                    </h3>
                    <p className="mb-3 text-xs text-[#737373]">Informe o total disponível; use 0 para zerar o tamanho.</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                      {produto.tamanhos_disponiveis.map((tamanho) => {
                        const chave = `${produto.id}-${tamanho}`;
                        const quantidadeAtual = produto.quantidade_em_estoque_por_tamanho[tamanho] || 0;
                        const quantidadeDigitada = quantidades[chave] ?? String(quantidadeAtual);
                        const quantidadeDesejada = Number(quantidadeDigitada);
                        const quantidadeValida = quantidadeDigitada.trim() !== "" &&
                          Number.isInteger(quantidadeDesejada) &&
                          quantidadeDesejada >= 0 &&
                          quantidadeDesejada <= 10000;
                        return (
                          <div key={tamanho} className="rounded-xl border border-[#E7E7E7] bg-white p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black uppercase text-[#0A0A0A]">{tamanho}</span>
                              <span className={`text-xs font-bold ${quantidadeAtual === 0 ? "text-[#B00000]" : "text-[#404040]"}`}>
                                {quantidadeAtual} un.
                              </span>
                            </div>
                            <div className="mt-2 flex gap-1.5">
                              <input
                                aria-label={`Estoque do tamanho ${tamanho} de ${produto.nome}`}
                                type="number"
                                min="0"
                                max="10000"
                                inputMode="numeric"
                                disabled={salvando === produto.id}
                                value={quantidadeDigitada}
                                onChange={(event) => setQuantidades((current) => ({ ...current, [chave]: event.target.value }))}
                                className="min-w-0 w-full rounded-lg border border-[#D4D4D4] px-2 py-2 text-center text-xs font-semibold outline-none focus:border-[#0A0A0A]"
                              />
                              <button
                                type="button"
                                aria-label={`Salvar estoque do tamanho ${tamanho}`}
                                title="Salvar estoque"
                                disabled={salvando === produto.id || !quantidadeValida || quantidadeDesejada === quantidadeAtual}
                                onClick={() => void atualizar({
                                  productId: produto.id,
                                  action: "stock",
                                  size: tamanho,
                                  quantity: quantidadeDesejada,
                                }, produto.id)}
                                className="inline-flex h-9 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0A] text-white transition hover:bg-[#D10000] disabled:opacity-40"
                              >
                                <Check size={16} aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          )}
        </section>
        <p className="text-center text-[11px] leading-5 text-[#888888]">
          As alterações são gravadas na planilha e podem levar até 30 segundos para aparecer no catálogo.
        </p>
      </div>
    </main>
  );
}

function ResumoCard({ label, valor, icone, destaque = false }: {
  label: string;
  valor: number;
  icone: React.ReactNode;
  destaque?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#E1E1E1] bg-white p-4 sm:p-5">
      <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl ${
        destaque ? "bg-red-50 text-[#D10000]" : "bg-[#F2F2F2] text-[#262626]"
      }`}>
        {icone}
      </div>
      <p className={`font-athletic text-3xl leading-none ${destaque ? "text-[#D10000]" : "text-[#0A0A0A]"}`}>{valor}</p>
      <p className="mt-1 text-[10px] font-bold uppercase leading-4 tracking-wider text-[#737373] sm:text-[11px]">{label}</p>
    </div>
  );
}
