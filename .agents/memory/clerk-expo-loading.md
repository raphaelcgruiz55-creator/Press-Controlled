---
name: Expo + Clerk loading
description: Regra de inicialização para evitar preview branco em apps Expo com Clerk.
---

O app deve manter a navegação principal montada enquanto o Clerk inicializa. `ClerkProvider` pode envolver a árvore, mas condicionar toda a UI a `ClerkLoaded` deixa o preview completamente branco quando a inicialização do Clerk fica pendente ou lenta.

**Why:** O bundle do Expo compilava sem erros e o workflow permanecia ativo, mas nenhuma tela era renderizada até remover o gate global de `ClerkLoaded`.

**How to apply:** Use estados de carregamento local nas telas que dependem de autenticação e permita que onboarding/landing e a estrutura de navegação sejam renderizados independentemente do evento `ClerkLoaded`.

Em qualquer sincronização autenticada que rode ao montar o app, registre o fornecedor do token antes de iniciar as chamadas da fila local. A sincronização pode aguardar essa prontidão, mas a navegação não deve aguardar.

**Why:** A ordem dos efeitos na primeira renderização pode disparar o reenvio offline sem o Bearer, receber `401` e manter a operação pendente até outra ação gerar uma nova tentativa.

**How to apply:** Exponha uma prontidão explícita do token ao provedor de dados e inicie a hidratação/sincronização autenticada somente depois dela.