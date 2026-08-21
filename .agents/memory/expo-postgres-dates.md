---
name: Datas PostgreSQL no Expo
description: Compatibilidade entre timestamps retornados pelo PostgreSQL e o parser de datas Hermes no Expo Go.
---

Trate timestamps recebidos do banco como uma fronteira de compatibilidade: normalize e valide o valor antes de formatá-lo na interface.

**Why:** Navegadores aceitam vários formatos informais de timestamp, mas o Hermes usado pelo Expo Go pode considerar as mesmas strings inválidas e fazer a formatação lançar `Invalid time value`.

**How to apply:** Centralize a conversão em um parser que retorne `null` para valores irrecuperáveis. Use timestamp seguro para ordenar e filtrar, e texto de fallback para renderização, sem apagar registros locais existentes.