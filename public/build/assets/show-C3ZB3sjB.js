import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{a as ee,i as te,n as t,p as n,t as r}from"./jsx-runtime-eJpEXc2x.js";import{t as ne}from"./button-_InaFV5j.js";import{t as i}from"./certificate-fonts-Ct96x6_S.js";var re=t(),ie=e(n(),1),a=r(),ae=[{value:`a4`,label:`A4 landscape`,cssSize:`A4 landscape`,width:`297mm`,height:`210mm`},{value:`letter`,label:`US Letter landscape`,cssSize:`Letter landscape`,width:`279.4mm`,height:`215.9mm`},{value:`legal`,label:`US Legal landscape`,cssSize:`Legal landscape`,width:`355.6mm`,height:`215.9mm`}];function oe(e){let t=(0,re.c)(107),{certificate:n}=e,[r,oe]=(0,ie.useState)(`a4`),o;t[0]===r?o=t[1]:(o=ae.find(e=>e.value===r)??ae[0],t[0]=r,t[1]=o);let s=o,le=`${n.title} · ${n.recipient_name}`,c;t[2]===le?c=t[3]:(c=(0,a.jsx)(te,{title:le}),t[2]=le,t[3]=c);let l;t[4]===Symbol.for(`react.memo_cache_sentinel`)?(l=(0,a.jsx)(`p`,{className:`font-semibold`,children:`Verified certificate`}),t[4]=l):l=t[4];let u;t[5]===n.identifier?u=t[6]:(u=(0,a.jsxs)(`div`,{children:[l,(0,a.jsxs)(`p`,{className:`text-sm text-muted-foreground`,children:[`ID: `,n.identifier]})]}),t[5]=n.identifier,t[6]=u);let d;t[7]===n.verification_url?d=t[8]:(d=(0,a.jsx)(ne,{variant:`outline`,asChild:!0,children:(0,a.jsx)(`a`,{href:n.verification_url,children:`Verification link`})}),t[7]=n.verification_url,t[8]=d);let f;t[9]===Symbol.for(`react.memo_cache_sentinel`)?(f=e=>oe(e.target.value),t[9]=f):f=t[9];let p;t[10]===Symbol.for(`react.memo_cache_sentinel`)?(p=ae.map(ce),t[10]=p):p=t[10];let m;t[11]===r?m=t[12]:(m=(0,a.jsxs)(`label`,{className:`grid gap-1 text-xs text-muted-foreground`,children:[`Paper size`,(0,a.jsx)(`select`,{value:r,onChange:f,className:`h-9 rounded-md border bg-background px-2 text-sm text-foreground`,children:p})]}),t[11]=r,t[12]=m);let h;t[13]===Symbol.for(`react.memo_cache_sentinel`)?(h=(0,a.jsx)(ne,{onClick:se,children:`Print certificate`}),t[13]=h):h=t[13];let g;t[14]!==d||t[15]!==m?(g=(0,a.jsxs)(`div`,{className:`flex flex-wrap items-end gap-2`,children:[d,m,h]}),t[14]=d,t[15]=m,t[16]=g):g=t[16];let _;t[17]!==g||t[18]!==u?(_=(0,a.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-3 print:hidden`,children:[u,g]}),t[17]=g,t[18]=u,t[19]=_):_=t[19];let v=`relative grid min-h-[32rem] place-content-center justify-items-center gap-5 overflow-hidden border-4 bg-white px-8 py-12 text-center text-zinc-900 shadow-lg print:min-h-0 print:shadow-none ${n.template===`minimal`?`border-transparent`:``}`,y=n.template===`minimal`?`transparent`:n.accent_color,b=n.background_image_url?`url(${n.background_image_url})`:void 0,x;t[20]!==y||t[21]!==b?(x={borderColor:y,backgroundImage:b,backgroundSize:`cover`,backgroundPosition:`center`},t[20]=y,t[21]=b,t[22]=x):x=t[22];let S;t[23]===n.background_image_url?S=t[24]:(S=n.background_image_url&&(0,a.jsx)(`div`,{className:`absolute inset-0 bg-white/75`}),t[23]=n.background_image_url,t[24]=S);let C;t[25]!==n.accent_color||t[26]!==n.template?(C=n.template===`modern`&&(0,a.jsx)(`div`,{className:`absolute inset-x-0 top-0 h-4`,style:{backgroundColor:n.accent_color}}),t[25]=n.accent_color,t[26]=n.template,t[27]=C):C=t[27];let ue=i[n.title_font],w;t[28]===ue?w=t[29]:(w={fontFamily:ue},t[28]=ue,t[29]=w);let T;t[30]!==n.event_title||t[31]!==w?(T=(0,a.jsx)(`p`,{id:`certificate-event-title`,className:`text-xs font-semibold tracking-[0.3em] text-zinc-500 uppercase`,style:w,children:n.event_title}),t[30]=n.event_title,t[31]=w,t[32]=T):T=t[32];let de=i[n.title_font],E;t[33]!==n.accent_color||t[34]!==de?(E={color:n.accent_color,fontFamily:de},t[33]=n.accent_color,t[34]=de,t[35]=E):E=t[35];let D;t[36]!==n.title||t[37]!==E?(D=(0,a.jsx)(`h1`,{id:`certificate-heading`,className:`text-3xl font-bold sm:text-4xl`,style:E,children:n.title}),t[36]=n.title,t[37]=E,t[38]=D):D=t[38];let fe=i[n.body_font],O;t[39]===fe?O=t[40]:(O=(0,a.jsx)(`p`,{id:`certificate-presented-label`,className:`text-sm text-zinc-600`,style:{fontFamily:fe},children:`This certificate is presented to`}),t[39]=fe,t[40]=O);let pe=i[n.name_font],k;t[41]===pe?k=t[42]:(k={fontFamily:pe},t[41]=pe,t[42]=k);let A;t[43]!==n.recipient_name||t[44]!==k?(A=(0,a.jsx)(`p`,{id:`certificate-recipient`,className:`text-4xl font-semibold sm:text-5xl`,style:k,children:n.recipient_name}),t[43]=n.recipient_name,t[44]=k,t[45]=A):A=t[45];let j=i[n.body_font],M;t[46]===j?M=t[47]:(M={fontFamily:j},t[46]=j,t[47]=M);let me=n.message,N;t[48]===n.event_title?N=t[49]:(N=(0,a.jsx)(`span`,{className:`font-semibold`,children:n.event_title}),t[48]=n.event_title,t[49]=N);let P;t[50]===n.event_date?P=t[51]:(P=new Intl.DateTimeFormat(void 0,{dateStyle:`long`,timeZone:`UTC`}).format(new Date(`${n.event_date}T00:00:00Z`)),t[50]=n.event_date,t[51]=P);let F;t[52]!==n.message||t[53]!==M||t[54]!==N||t[55]!==P?(F=(0,a.jsxs)(`p`,{id:`certificate-message`,className:`max-w-2xl text-base leading-relaxed text-zinc-700`,style:M,children:[me,` `,N,` `,`on`,` `,P,`.`]}),t[52]=n.message,t[53]=M,t[54]=N,t[55]=P,t[56]=F):F=t[56];let I=i[n.signer_font],L;t[57]===I?L=t[58]:(L={fontFamily:I},t[57]=I,t[58]=L);let R;t[59]===n.signature_image_url?R=t[60]:(R=n.signature_image_url&&(0,a.jsx)(`img`,{src:n.signature_image_url,alt:`Electronic signature`,className:`mb-1 h-16 max-w-48 object-contain`}),t[59]=n.signature_image_url,t[60]=R);let he=n.signer_name||`Event Organizer`,z;t[61]===he?z=t[62]:(z=(0,a.jsx)(`p`,{className:`font-semibold`,children:he}),t[61]=he,t[62]=z);let ge=n.signer_title||`Organizer`,B;t[63]===ge?B=t[64]:(B=(0,a.jsx)(`p`,{className:`text-sm text-zinc-600`,children:ge}),t[63]=ge,t[64]=B);let V;t[65]!==L||t[66]!==R||t[67]!==z||t[68]!==B?(V=(0,a.jsxs)(`div`,{id:`certificate-signer`,className:`mt-4 flex min-w-56 flex-col items-center border-t border-zinc-400 pt-3`,style:L,children:[R,z,B]}),t[65]=L,t[66]=R,t[67]=z,t[68]=B,t[69]=V):V=t[69];let H;t[70]!==T||t[71]!==D||t[72]!==O||t[73]!==A||t[74]!==F||t[75]!==V?(H=(0,a.jsxs)(`div`,{className:`relative z-10 grid justify-items-center gap-5`,children:[T,D,O,A,F,V]}),t[70]=T,t[71]=D,t[72]=O,t[73]=A,t[74]=F,t[75]=V,t[76]=H):H=t[76];let _e=i[n.body_font],U;t[77]===_e?U=t[78]:(U={fontFamily:_e},t[77]=_e,t[78]=U);let W;t[79]===n.identifier?W=t[80]:(W=(0,a.jsxs)(`span`,{children:[`Certificate ID: `,n.identifier]}),t[79]=n.identifier,t[80]=W);let G;t[81]===n.issued_at?G=t[82]:(G=new Intl.DateTimeFormat(void 0,{dateStyle:`medium`}).format(new Date(n.issued_at)),t[81]=n.issued_at,t[82]=G);let K;t[83]===G?K=t[84]:(K=(0,a.jsxs)(`span`,{children:[`Issued`,` `,G]}),t[83]=G,t[84]=K);let q;t[85]!==U||t[86]!==W||t[87]!==K?(q=(0,a.jsxs)(`footer`,{id:`certificate-footer`,className:`relative z-10 flex flex-wrap justify-center gap-x-5 text-xs text-zinc-700`,style:U,children:[W,K]}),t[85]=U,t[86]=W,t[87]=K,t[88]=q):q=t[88];let J;t[89]!==v||t[90]!==x||t[91]!==S||t[92]!==C||t[93]!==H||t[94]!==q?(J=(0,a.jsxs)(`article`,{id:`certificate-print`,className:v,style:x,children:[S,C,H,q]}),t[89]=v,t[90]=x,t[91]=S,t[92]=C,t[93]=H,t[94]=q,t[95]=J):J=t[95];let Y,X;t[96]===Symbol.for(`react.memo_cache_sentinel`)?(Y=(0,a.jsx)(`p`,{className:`text-center text-sm text-muted-foreground print:hidden`,children:`This certificate ID is valid. Share this page to verify its authenticity.`}),X=(0,a.jsx)(ee,{href:`/`,className:`text-center text-sm text-primary hover:underline print:hidden`,children:`Return to events`}),t[96]=Y,t[97]=X):(Y=t[96],X=t[97]);let Z;t[98]!==_||t[99]!==J?(Z=(0,a.jsxs)(`main`,{className:`mx-auto grid min-h-screen w-full max-w-5xl content-center gap-6 px-4 py-8`,children:[_,J,Y,X]}),t[98]=_,t[99]=J,t[100]=Z):Z=t[100];let ve=`
                @media print {
                    @page {
                        size: ${s.cssSize};
                        margin: 0;
                    }

                    html,
                    body {
                        width: ${s.width} !important;
                        height: ${s.height} !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        overflow: hidden !important;
                        background: #fff !important;
                    }

                    body * {
                        visibility: hidden !important;
                    }

                    #certificate-print,
                    #certificate-print * {
                        visibility: visible !important;
                    }

                    #certificate-print {
                        position: fixed !important;
                        inset: 0 !important;
                        box-sizing: border-box !important;
                        width: ${s.width} !important;
                        height: ${s.height} !important;
                        margin: 0 !important;
                        padding: 12mm !important;
                        overflow: hidden !important;
                        border-radius: 0 !important;
                        box-shadow: none !important;
                        break-inside: avoid !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }

                    #certificate-print > div.relative.z-10 {
                        width: 100% !important;
                        gap: 7mm !important;
                    }

                    #certificate-event-title {
                        font-size: 13pt !important;
                    }

                    #certificate-heading {
                        font-size: 38pt !important;
                        line-height: 1.12 !important;
                    }

                    #certificate-presented-label {
                        font-size: 15pt !important;
                    }

                    #certificate-recipient {
                        font-size: 48pt !important;
                        line-height: 1.1 !important;
                    }

                    #certificate-message {
                        max-width: 245mm !important;
                        font-size: 18pt !important;
                        line-height: 1.35 !important;
                    }

                    #certificate-signer {
                        min-width: 72mm !important;
                        margin-top: 2mm !important;
                        padding-top: 3mm !important;
                        font-size: 16pt !important;
                    }

                    #certificate-signer img {
                        height: 24mm !important;
                        max-width: 65mm !important;
                    }

                    #certificate-footer {
                        gap: 5mm !important;
                        font-size: 10pt !important;
                    }
                }
            `,Q;t[101]===ve?Q=t[102]:(Q=(0,a.jsx)(`style`,{children:ve}),t[101]=ve,t[102]=Q);let $;return t[103]!==c||t[104]!==Z||t[105]!==Q?($=(0,a.jsxs)(a.Fragment,{children:[c,Z,Q]}),t[103]=c,t[104]=Z,t[105]=Q,t[106]=$):$=t[106],$}function se(){return window.print()}function ce(e){return(0,a.jsx)(`option`,{value:e.value,children:e.label},e.value)}export{oe as default};