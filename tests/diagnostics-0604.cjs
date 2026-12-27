'use strict';
// Один и тот же протокол применяется к старой альфе и к интегрированной версии.
const validate=require('./diagnostics.cjs');
module.exports=report=>validate(report,'06.04');
if(require.main===module)require('node:child_process').execFileSync(process.execPath,[require.resolve('./diagnostics.cjs'),'06.04'],{stdio:'inherit'});
