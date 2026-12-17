# Prompt: análise dos áudios do Pedro sobre os detalhes da corrida

Cole o texto abaixo na LLM local, junto com os 3 áudios de 17/12:

- `audio_20261217_085557_3A2F309DD6F8C3393EF9.ogg` (08:55)
- `audio_20261217_085949_3A67667DE51C89E29C1E.ogg` (08:59)
- `audio_20261217_101119_3A7BB81A4DC1C7113761.ogg` (10:11)

Pasta: `~/.local/share/whatsapp-mcp/whatsapp-bridge/store/556192184519@s.whatsapp.net/`

---

Você vai analisar áudios de WhatsApp do Pedro, sócio do app de corrida Paceless.
Os áudios misturam assuntos. Só interessa o que ele falar sobre o **Paceless**,
em especial a **tela de detalhe da atividade (corrida)**. Ignore tudo sobre
outros projetos: catraca, visitantes, dashboard, Brasília Shopping, relatórios,
Azure, Connect. Não resuma esses outros assuntos.

## Contexto

- O Pedro usa iPhone (TestFlight, build 17) e um relógio Garmin fenix 8.
- Antes, as corridas do Garmin chegavam só com o resumo, sem gráficos.
- Em 15/12 passamos a buscar os detalhes no Garmin (rota, splits, FC, ritmo,
  cadência e altitude segundo a segundo). 5 das 7 corridas dele receberam
  detalhes. Faltam as duas de 11/12, às 17:35 (820 m) e às 17:44 (3,8 km).
- Em 17/12 de manhã publicamos um OTA (update silencioso) com a tela nova:
  ritmo segundo a segundo, cadência e elevação. O ID do update no iPhone
  começa com `01a283da`. O update só aplica depois de fechar o app por
  completo e abrir de novo (às vezes precisa repetir).
- Para ver o ID do update: tocar 7 vezes no número da versão, nas
  configurações do app.

## O que extrair

1. **Transcrição** só dos trechos sobre o Paceless, palavra por palavra, com o
   horário do áudio e o minuto aproximado.
2. **O que ele diz que não aparece**: liste cada item (gráfico de ritmo, FC,
   zonas, cadência, elevação, mapa, splits, outro). Para cada um, diga em
   qual corrida (data, hora, distância), se ele disser.
3. **O que ele diz que aparece** e está certo.
4. **Pistas para o diagnóstico**:
   - ele fechou o app por completo e abriu de novo depois das 9h de 17/12?
   - ele falou o ID do update ou a versão?
   - a corrida que ele abriu é uma das duas de 11/12 sem detalhes?
   - a corrida é do Garmin ou gravada pelo próprio app?
   - ele mandou print? O que o print mostra?
5. **Pedidos novos ou mudanças** que ele quer na tela (o que quer igual ao
   vídeo de referência que ele mandou antes, o que quer diferente).
6. **Dúvidas**: trechos inaudíveis ou ambíguos, marcados como tal. Não invente
   o que não dá para ouvir.

## Formato da resposta

Markdown em português, com as seções 1 a 6 acima. No fim, uma lista curta de
**perguntas para mandar ao Pedro** que resolveriam o que ficou em aberto.
