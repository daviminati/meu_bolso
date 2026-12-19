# Meu Bolso — Controle Financeiro

App web responsivo e simples para você controlar suas receitas, despesas, orçamento mensal e limites por categoria — sem precisar de login ou servidor. Todos os dados ficam salvos localmente no navegador (`localStorage`).

## Como abrir

- **No PC:** dê um duplo clique em `index.html` (abre direto no navegador).
- **Para testar em um servidor local (opcional):**
  ```powershell
  python -m http.server 8000
  ```
  e acesse `http://localhost:8000`.

## Principais recursos

- **Visão Geral:** saldo do mês, receitas, despesas, % do orçamento usado, alertas automáticos de limite, gráfico de rosca por categoria, últimos lançamentos e comparativo dos últimos 6 meses.
- **Lançamentos:** cadastre, edite e exclua receitas e despesas com busca, filtros e ordenação. Ao lançar uma despesa, o app mostra **antes de salvar** o impacto no limite da categoria.
- **Orçamento e Limites:** defina um teto geral mensal (com cálculo automático de quanto você ainda pode gastar por dia) e limites individuais por categoria.
- **Alertas Inteligentes:** avisos automáticos em amarelo (padrão 80%, personalizável em Ajustes) e vermelho (≥ 100% do limite).
- **Ajustes & Backup:** tema claro/escuro, gerenciamento de categorias, backup/restauração em JSON, exportação CSV compatível com Excel e opção de carregar dados de exemplo.
