# Liveblocks para Presença ao vivo

Durante `escrevendo`, jogadores não devem ver o **Prompt** alheio — só cursores e sinais de atividade. O monorepo usa TanStack Start + tRPC.

**Implementação atual (MVP):** presença via tRPC (polling): `avatarKind` por **Assento**, flag `isTyping` e contagem de caracteres (sem conteúdo). UI: arena “Dojo ao vivo” com **avatares flutuantes** (robô, gato, foguete, fantasma, mini dev).

**Próximo passo opcional:** **Liveblocks** para cursores mais suaves (menos latência que polling), mesma regra de privacidade — sem compartilhar texto entre assentos.

**Considered Options:** Liveblocks desde o dia 1; Socket.IO; exibir texto read-only (rejeitado na UX).

**Consequences:** polling ~1,5s limita fluidez dos cursores; Liveblocks adiciona SaaS e secrets. Avaliação e ranking permanecem no backend.