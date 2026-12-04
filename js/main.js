(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { AuthGate, setupLocalApi } = AG;

  setupLocalApi();
  ReactDOM.createRoot(document.getElementById('root')).render(jsx`<${AuthGate} />`);
})((window.AG = window.AG || {}));
