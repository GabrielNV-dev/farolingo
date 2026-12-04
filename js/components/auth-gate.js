(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useEffect, useState } = React;
  const { App, LoginView, authService, setStorageUser } = AG;

  /** Mostra a tela de login até existir um usuário; só então abre o app com os dados dele. */
  function AuthGate() {
    const [uid, setUid] = useState(undefined); // undefined = verificando, null = deslogado

    useEffect(() => {
      let activeUid = null;
      return authService.onChange(async (user) => {
        // Saiu ou trocou de conta: recarrega para não sobrar nada do usuário anterior na memória.
        if (activeUid && user?.uid !== activeUid) {
          window.location.reload();
          return;
        }
        if (user) {
          activeUid = user.uid;
          await setStorageUser(user.uid);
        }
        setUid(user ? user.uid : null);
      });
    }, []);

    if (uid === undefined) {
      return jsx`<div className="min-h-screen flex items-center justify-center bg-slate-50 font-extrabold text-slate-800">Carregando...</div>`;
    }
    return uid ? jsx`<${App} key=${uid} />` : jsx`<${LoginView} />`;
  }

  AG.AuthGate = AuthGate;
})((window.AG = window.AG || {}));
