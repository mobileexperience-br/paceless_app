# Prompt: reenviar o Paceless 1.0 para a Apple com o build 17

Cole tudo abaixo da linha na LLM do navegador, só depois de ter o link do vídeo do Pedro. Troque `[LINK DO VÍDEO]` pelo link
do YouTube (Não listado) antes de colar.

Já foi feito pelo terminal:
- Support URL trocada para `https://paceless.pages.dev/suporte/`.
- Build 17 gerado e enviado ao App Store Connect. Ele corrige o Sign in with Apple e tira as menções ao Google Play.

---

Tarefa: reenviar a versão **1.0** do app **Paceless** para revisão da Apple, com o build **17**. Não pare para confirmar cada
passo. Pare só para: senha, termo legal novo ou erro que este roteiro não resolva.

**Proibido:**
- mudar preços;
- criar assinaturas;
- apagar qualquer coisa;
- mexer na conta me@theosarkhe.com.

1. Abra <https://appstoreconnect.apple.com> › Apps › **Paceless** › **Distribuição** › versão iOS **1.0**.
2. Em **Build**, remova o build 16 e selecione o **17**. Se o 17 ainda estiver "Processando", espere e recarregue. Se pedir
   conformidade de exportação (criptografia), responda que **não usa criptografia além da padrão do sistema**.
3. Confira em **Informações do app**, ou na própria versão, que a **URL de suporte** é `https://paceless.pages.dev/suporte/`.
4. Em **Informações para revisão do app › Notas**, substitua o texto por:

```
Paceless 1.0 is completely free: there are no subscriptions, purchases or paid content. The subscription screen only says "As assinaturas chegam em breve" (coming soon).
Sign in with Apple was fixed (the backend provider was disabled) and works on iPhone and iPad.
The Bluetooth heart-rate strap and the Garmin connection are optional; every feature works without them. Hardware pairing demo on a physical iPhone: [LINK DO VÍDEO]
Demo account: use the one already filled in these review details.
```

5. Vá em **App Review** (Central de Resolução / mensagens) e responda à rejeição de 02/12 com:

```
Hello, thank you for the review. We addressed every item in build 17:
- 2.1(a) Sign in with Apple: the error came from our authentication backend, where the Apple provider was disabled. It is now enabled and tested.
- 2.3.10: all references to other platforms were removed from the app binary.
- 1.5: the Support URL now points to https://paceless.pages.dev/suporte/, with our contact e-mail.
- 2.1(b) Business model: Paceless 1.0 is completely free. There are no paid subscriptions, paid features or paid content in this version, and nothing is unlocked outside of In-App Purchase. The subscription screen only shows "As assinaturas chegam em breve" (coming soon) and offers no purchase. Answers: 1) No users currently use paid subscriptions. 2) Subscriptions cannot be purchased anywhere. 3) None. 4) None.
- 2.1 Hardware: the Bluetooth heart-rate strap and the Garmin connection are optional; all app features work without them. A demo video recorded on a physical iPhone showing pairing and a workout with the strap: [LINK DO VÍDEO]
```

6. Salve e clique em **Adicionar para revisão** › **Enviar para revisão**. Se a App Compliance pedir de novo a declaração
   de dispositivo médico, responda **não é um dispositivo médico**.
7. Me entregue uma tabela com o build selecionado, a Support URL, o status da versão e qualquer erro que aparecer.
