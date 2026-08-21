---
name: Saída segura de formulários Expo
description: Regra para impedir perda de rascunhos em telas modais Expo sem bloquear a saída após um salvamento.
---

Em formulários com rascunho, a confirmação de saída precisa proteger a remoção da rota, não apenas um botão de voltar personalizado. Cubra gesto/modal nativo e botão físico do Android, preserve um fallback quando não houver histórico e libere explicitamente a saída programática depois que o salvamento for concluído.

**Why:** Uma seta personalizada não intercepta todos os retornos do sistema. Por outro lado, um bloqueio global de remoção também pode reter a tela depois de salvar, se a navegação de sucesso não for identificada como permitida.

**How to apply:** Exiba confirmação só quando o formulário estiver realmente diferente de sua base. Use a proteção de remoção da navegação para gestos e pilha nativa, trate o voltar físico do Android e mantenha a ação original pendente até a pessoa confirmar. Antes de navegar após salvar, permita essa remoção ou rebase o estado do formulário.