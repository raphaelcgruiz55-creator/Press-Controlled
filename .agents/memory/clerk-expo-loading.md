---
name: Expo + Clerk loading
description: Regra de inicialização para evitar preview branco em apps Expo com Clerk.
---

O app deve manter a navegação principal montada enquanto o Clerk inicializa. `ClerkProvider` pode envolver a árvore, mas condicionar toda a UI a `ClerkLoaded` deixa o preview completamente branco quando a inicialização do Clerk fica pendente ou lenta.

**Why:** O bundle do Expo compilava sem erros e o workflow permanecia ativo, mas nenhuma tela era renderizada até remover o gate global de `ClerkLoaded`.

**How to apply:** Use estados de carregamento local nas telas que dependem de autenticação e permita que onboarding/landing e a estrutura de navegação sejam renderizados independentemente do evento `ClerkLoaded`.