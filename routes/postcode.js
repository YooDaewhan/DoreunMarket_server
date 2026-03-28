const express = require('express');
const router  = express.Router();

router.get('/postcode', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    html, body, #wrap { width:100%; height:100%; overflow:hidden; }
  </style>
</head>
<body>
  <div id="wrap"></div>
  <script src="https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js"></script>
  <script>
    window.onload = function() {
      new daum.Postcode({
        oncomplete: function(data) {
          var addr = data.addressType === 'R' ? data.roadAddress : data.jibunAddress;
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'address',
              zonecode: data.zonecode,
              address: addr,
              buildingName: data.buildingName || '',
            }));
          }
        },
        onclose: function() {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'close' }));
          }
        },
      }).embed(document.getElementById('wrap'), { autoClose: true });
    };
  </script>
</body>
</html>
  `);
});

module.exports = router;
