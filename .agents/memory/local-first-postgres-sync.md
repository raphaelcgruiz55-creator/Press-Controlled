---
name: Sincronização local primeiro
description: Regra de segurança para sincronizar dados locais de saúde com o PostgreSQL sem perda em falhas de rede.
---

Mantenha uma fila durável, ordenada e de escrita antecipada para toda alteração local. Registre a operação antes de mudar o backup local, reenvie operações idempotentes na ordem original e só aplique um retrato remoto quando não houver pendências.

**Why:** Uma resposta de rede perdida, uma queda do app entre escritas ou um retrato remoto atrasado podem apagar uma criação ou edição local que ainda não chegou ao servidor. Compactar uma criação pendente com uma edição também falha quando a criação foi aceita pelo servidor, mas a confirmação se perdeu.

**How to apply:** Preserve criar, editar e excluir como operações explícitas até a confirmação durável. Serialize enfileiramento, reenvio e aplicação do retrato remoto no mesmo bloqueio. Em qualquer falha, preserve tanto os dados locais quanto a operação para uma nova tentativa.