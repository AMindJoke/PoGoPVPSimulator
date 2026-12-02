(function(root){
  'use strict';
  const candidateMetrics=candidate=>[candidate.backups,candidate.sensitivity?.switchHolds??candidate.switchEven,candidate.closerWins];
  function explainCandidate(candidate,reference,ownTeam,opponentTeam){
    const metrics=candidateMetrics(candidate),total=candidate.total;
    const name=slot=>ownTeam[slot]?.name||'This Pok\u00e9mon';
    const opponentName=slot=>opponentTeam[slot]?.name||'Unknown opponent';
    const focus=candidate.style==='Switch resilience'
      ? `${name(candidate.switch)} wins or draws against ${metrics[1]}/${total} opponents across all even shields, without using an extra shield.`
      : candidate.style==='Shield closer'
        ? `${name(candidate.closer)} wins ${metrics[2]}/${total} matchups with a 1\u20130 shield advantage.`
        : `At 1\u20131, ${metrics[0]}/${total} opponents have at least two winning answers in this trio.`;
    let tradeoff='';
    if(reference&&reference!==candidate){
      const base=candidateMetrics(reference),labels=[['opponent with a backup win','opponents with a backup win'],['switch hold','switch holds'],['closer win at 1\u20130','closer wins at 1\u20130']];
      const changes=metrics.flatMap((value,i)=>{
        const delta=value-base[i],count=Math.abs(delta);
        return delta?[`${count} ${delta>0?'more':'fewer'} ${labels[i][count===1?0:1]}`]:[];
      });
      const sameMembers=[...candidate.slots].sort((a,b)=>a-b).join(',')===[...reference.slots].sort((a,b)=>a-b).join(',');
      tradeoff=changes.length
        ? `Compared with ${reference.style}: ${changes.join('; ')}.`
        : `Same three counts as ${reference.style}; ${sameMembers?'the same Pok\u00e9mon in different roles':'a different lineup'}.`;
    }
    const riskSlots=candidate.gaps?.length?candidate.gaps:candidate.sole?.length?candidate.sole.map(answer=>answer.opponentSlot)
      :candidate.context?.reply?.covered?candidate.context.reply.slots:candidate.uncoveredLead||[];
    return {focus,tradeoff,riskNames:[...new Set(riskSlots)].map(opponentName).join(', '),
      replyRisks:candidate.sensitivity?.risks?.length??null};
  }
  function compareCandidates(candidates){
    const groups=new Map(),first=candidates[0];
    return candidates.map((candidate,index)=>{
      const key=candidate.slots.join(','),earlier=groups.get(key);
      if(earlier){earlier.styles.push(candidate.style);return {duplicate:true};}
      const item={duplicate:false,styles:[candidate.style],index,
        sameMembers:!!first&&index>0&&[...candidate.slots].sort().join(',')===[...first.slots].sort().join(','),
        changedRoles:first?candidate.slots.map((slot,i)=>slot!==first.slots[i]):[false,false,false],
        metrics:candidateMetrics(candidate),total:candidate.total};
      groups.set(key,item);return item;
    });
  }
  function restoreContext(context,candidates,team){
    if(!context)return {view:'trios'};
    const index=candidates.findIndex(c=>c.slots.map(slot=>team[slot]?.pokemonId).join(',')===context.lineup);
    if(context.view==='matchups'&&context.lineup&&index<0)return {view:'trios',missing:true};
    return {...context,index};
  }
  root.PvPeakTeamWorkspace={compareCandidates,restoreContext,explainCandidate,create(options){
    const $=id=>document.getElementById(id),escape=options.escapeHtml;
    const workspace=$('teamOpponentPanel').querySelector('.team-trio');
    workspace.id='teamAnalysisWorkspace';workspace.dataset.workspaceView='trios';
    let view='trios',preview=null,baselineSlot=null,ownTouched=false,mode='meta',modeTouched=false;
    const selectionKey='pogo-pvp-team-workspace-lineup-v1';let savedSelection=null;
    const switchViews=new Map();
    try{savedSelection=JSON.parse(localStorage.getItem(selectionKey));}catch(_){}
    const cupRules=()=>options.cup?.()?.eligibility.rules;
    const fingerprint=()=>{
      const teams=[options.own().league,options.own().team,options.opponent().team];
      const rules=cupRules();
      return JSON.stringify(rules?[...teams,rules]:teams);
    };
    const node=(tag,id,markup)=>{const el=document.createElement(tag);if(id)el.id=id;if(markup)el.innerHTML=markup;return el;};
    const nav=node('nav','teamWorkspaceNav',['trios','matchups','farm'].map((id,i)=>`<button type="button" data-workspace-view="${id}" aria-controls="teamWorkspace${id}" aria-pressed="${i===0}">${['Which three?','Matchups','Farm'][i]}</button>`).join(''));nav.setAttribute('aria-label','Team analysis');
    $('teamTrioTitle').textContent='Prepare your trio';
    const setup=node('div','teamWorkspaceSetup','<h4>1. Opponent team</h4>');
    const opponent=$('teamOpponentPanel');
    [opponent.querySelector('.team-opponent-toolbar'),$('teamOpponentRoster'),opponent.querySelector('.team-opponent-controls'),opponent.querySelector('.team-opponent-energy'),$('teamOpponentStatus')].forEach(el=>setup.append(el));
    workspace.querySelector('header').after(setup);setup.after(nav);
    const current=node('div','teamWorkspaceCurrent');setup.before(current);
    const panels={};['trios','matchups','farm'].forEach(id=>{panels[id]=node('section','teamWorkspace'+id);panels[id].className='team-workspace-panel';panels[id].setAttribute('aria-label',id==='trios'?'Suggested trios':id==='matchups'?'Trio matchups':'Farm after a loss');workspace.append(panels[id]);});
    const manual=node('details','teamWorkspaceManual','<summary>Choose your own trio · optional</summary>');manual.append($('teamTrioPicker'));
    panels.matchups.append($('teamTrioSummary'));
    panels.trios.append($('teamTrioSuggestions'));current.after(manual);$('teamTrioSuggestions').open=true;
    const conditions=node('div','teamWorkspaceConditions','<h4>2. Conditions</h4>');
    setup.querySelector('.team-opponent-controls').before(conditions);
    conditions.append(setup.querySelector('.team-opponent-controls'),setup.querySelector('.team-opponent-energy'),$('teamRolesDelay').closest('label'));
    $('teamOpponentShieldsA').setAttribute('aria-label','Your shields');$('teamOpponentShieldsB').setAttribute('aria-label','Opponent shields');
    conditions.append(node('p',null,'Shields & energy apply to comparison matchups and farm. Role checks use their own shield scenarios, full HP and zero energy.'));
    setup.append(manual);
    const actions=node('div','teamWorkspaceActions','<span role="status" aria-live="polite"></span><button type="button" data-analyze>Analyze</button><button type="button" class="secondary" data-cancel hidden>Cancel</button>');setup.append(actions);
    const recap=node('div','teamWorkspaceRecap');setup.before(recap);
    let editing=true,accepted='',pending=null,advancing=false,flowError='',returnContext=null,resumeNotice='',lastMatchup=null,lastViewedLineup=null,lastRole='lead',farmRestore=null;
    function rememberContext(){
      if(!accepted||returnContext)return;
      const card=results.querySelector('.team-role-trio:not([hidden])');
      returnContext={view,lineup:view==='matchups'?(lastViewedLineup||savedSelection?.ids||null):null,
        role:card?.querySelector('[data-role-view][aria-pressed=true]')?.dataset.roleView||lastRole,baselineId:options.own().team[baselineSlot]?.pokemonId,
        farmLoss:options.own().team[Number($('teamTrioFarmResults').querySelector('[data-farm-loss][aria-pressed=true]')?.dataset.farmLoss)]?.pokemonId,
        farmFoe:options.opponent().team[Number($('teamTrioFarmResults').querySelector('[data-farm-foe][aria-pressed=true]')?.dataset.farmFoe)]?.pokemonId};
    }
    function resume(){
      const state=options.rolesState(),target=restoreContext(returnContext,state.analysis.suggestions,options.own().team);
      view=target.view;preview=target.lineup||null;
      if(target.baselineId)baselineSlot=options.own().team.findIndex(member=>member?.pokemonId===target.baselineId);
      resumeNotice=target.missing?'Previous lineup is no longer suggested. Choose a new trio.':'';
      returnContext=null;sync();
      if(target.index>=0&&view==='matchups')options.rolesUI().show(target.index,target.role);
      if(view==='matchups'&&lastMatchup){
        const slot=options.own().team.findIndex(member=>member?.pokemonId===lastMatchup.own),enemy=options.opponent().team.findIndex(member=>member?.pokemonId===lastMatchup.enemy);
        const cell=results.querySelector(`.team-role-trio:not([hidden]) [data-role-battle="${slot}"][data-role-opponent="${enemy}"][data-role-scenario="${lastMatchup.scenario}"]`);
        if(cell&&!cell.closest('[hidden]'))cell.focus({preventScroll:true});
      }
      if(view==='farm'){farmRestore=target;sync();if(selectedSlots().length===3&&options.farmState().phase==='idle')options.startFarm();}
    }
    const inputKey=()=>JSON.stringify([fingerprint(),options.opponent().shields,options.opponent().energy,options.delay()]);
    const comparisonReady=()=>{const rows=options.rows(),slots=options.own().team.map((member,slot)=>member?slot:null).filter(slot=>slot!==null);return !!rows.length&&rows.every(row=>slots.every(slot=>!!row.cells[slot]));};
    function advance(){
      if(!pending||advancing)return;advancing=true;
      queueMicrotask(()=>{advancing=false;if(!pending)return;
        if(pending.key!==inputKey()){options.cancelRoles();pending=null;sync();return;}
        if(pending.phase==='comparison'){
          if(options.comparisonActive())return;
          if(!comparisonReady()||options.comparisonFailed()){flowError='Some matchups could not be prepared. Analyze again to retry.';pending=null;sync();return;}
          pending.phase='roles';options.startRoles();
        }
        const state=options.rolesState();
        if(state.phase==='complete'){accepted=pending.key;pending=null;editing=false;resume();nav.scrollIntoView({block:'nearest'});}
        else if(state.phase==='error'||state.phase==='idle'){pending=null;sync();}
      });
    }
    actions.onclick=e=>{
      if(e.target.closest('[data-cancel]')){pending=null;options.cancelComparison();options.cancelRoles();sync();}
      if(e.target.closest('[data-analyze]')){
        if(options.cup?.()?.comparisonIssue)return;
        if(options.own().team.filter(Boolean).length<3){ownSetup.open=true;$('teamBuilderRoster').querySelector('[data-team-add]')?.click();return;}
        if(!options.opponent().team.some(Boolean)){$('teamOpponentRoster').querySelector('[data-team-add]')?.click();return;}
        if(pending)return;flowError='';pending={key:inputKey(),phase:'comparison'};
        if(!comparisonReady()||options.comparisonFailed())options.startComparison();sync();advance();
      }
    };
    recap.onclick=()=>{rememberContext();editing=true;sync();setup.scrollIntoView({block:'start'});};
    const baseline=node('div','teamWorkspaceBaseline');panels.matchups.append(baseline);
    const roster=node('details','teamWorkspaceRoster','<summary>Full roster matchup matrix</summary>');roster.append($('teamOpponentResults'));panels.matchups.append(roster);
    const farmEmpty=node('p','teamWorkspaceFarmEmpty');panels.farm.append(farmEmpty,$('teamTrioFarm'));$('teamTrioFarm').open=true;
    const farmPrepare=node('div','teamWorkspaceFarmPrepare','<button type="button">Prepare comparison matchups</button>');farmEmpty.after(farmPrepare);
    farmPrepare.querySelector('button').onclick=()=>$('teamOpponentAnalyze').click();
    const ownSetup=node('details','teamWorkspaceOwnSetup','<summary>Your team · edit Pokémon & moves</summary>');$('teamBuilderRoster').before(ownSetup);ownSetup.append($('teamBuilderRoster'));
    const metaTools=node('details','teamWorkspaceMetaTools','<summary>Against the Meta</summary>');
    const metaSiblings=[];for(let next=opponent.nextElementSibling;next;next=next.nextElementSibling)metaSiblings.push(next);
    opponent.after(metaTools);metaSiblings.forEach(el=>metaTools.append(el));
    const modes=node('div','teamWorkspaceModes');opponent.before(modes);
    const modeTabs=node('div','teamWorkspaceModeTabs',['team','meta'].map((id,i)=>`<button type="button" id="teamMode-${id}" role="tab" data-analysis-mode="${id}" aria-controls="${i===0?'teamOpponentPanel':'teamWorkspaceMetaTools'}" aria-selected="false"><b>${i===0?'Against a team':'Against the Meta'}</b><span>${i===0?'Choose a trio & plan your matchups':'Check coverage & improve your six'}</span></button>`).join(''));modeTabs.setAttribute('role','tablist');modeTabs.setAttribute('aria-label','Choose your analysis');
    modes.append(modeTabs,opponent,metaTools);
    [opponent,metaTools].forEach((panel,i)=>{panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',`teamMode-${i===0?'team':'meta'}`);panel.open=true;});
    const teamIntro=node('div',null,'<h3>Prepare your trio</h3><p>Set up the opposing team and conditions, then analyze.</p>');teamIntro.className='team-workspace-intro';opponent.querySelector(':scope > summary').after(teamIntro);
    workspace.querySelector('header').hidden=true;
    const metaIntro=node('div',null,'<h3>Test your team against the Meta</h3><p>Choose the field and shields, then prepare matchups to see your coverage.</p>');metaIntro.className='team-workspace-intro';metaTools.querySelector('summary').after(metaIntro);
    $('teamMetaTitle').textContent='Conditions';
    function selectMode(next,focus=false){mode=next;modeTouched=true;sync();if(focus)modeTabs.querySelector(`[data-analysis-mode="${mode}"]`).focus({preventScroll:true});}
    modeTabs.onclick=e=>{const button=e.target.closest('[data-analysis-mode]');if(button)selectMode(button.dataset.analysisMode);};
    modeTabs.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();selectMode(e.key==='Home'?'team':e.key==='End'?'meta':mode==='team'?'meta':'team',true);};
    const results=$('teamRolesResults');
    const selectedSlots=()=>options.trioIds().map(id=>options.own().team.findIndex(member=>member?.pokemonId===id)).filter(slot=>slot>=0);
    const sprite=(member,slot)=>`<img data-workspace-sprite="${slot}" alt="${escape(member.name)}">`;
    function show(next,focus=false){resumeNotice='';view=next;workspace.dataset.workspaceView=next;sync();if(next==='farm'&&selectedSlots().length===3&&comparisonReady()&&options.farmState().phase==='idle')options.startFarm();if(focus){nav.querySelector(`[data-workspace-view="${next}"]`).focus({preventScroll:true});nav.scrollIntoView({block:'nearest'});}}
    function showMatchups(index,role='lead',selected=false){preview=options.rolesState().analysis?.suggestions[index]?.slots.map(slot=>options.own().team[slot]?.pokemonId).join(',')||null;lastViewedLineup=preview;lastRole=role;if(selected&&preview&&!cupRules()){savedSelection={ids:preview,source:fingerprint()};try{localStorage.setItem(selectionKey,JSON.stringify(savedSelection));}catch(_){}}show('matchups');options.rolesUI().show(index,role);nav.scrollIntoView({block:'nearest'});}
    results.addEventListener('click',e=>{const tab=e.target.closest('[data-role-view]');if(tab)lastRole=tab.dataset.roleView;},true);
    function baselineMarkup(slots){
      const rows=options.rows(),own=options.own(),enemy=options.opponent();
      if(!slots.includes(baselineSlot))baselineSlot=slots[0];
      if(slots.length!==3)return '<p>Choose a trio in Which three? to view its matchups.</p>';
      const member=own.team[baselineSlot];
      return `<div class="team-workspace-baseline-head"><b>Your trio · comparison matchups</b><small>Roles not assigned · use a suggested trio for role checks</small></div><div class="team-workspace-members">${slots.map(slot=>`<button type="button" data-workspace-slot="${slot}" aria-pressed="${slot===baselineSlot}">${sprite(own.team[slot],slot)}<b>${escape(own.team[slot].name)}</b></button>`).join('')}</div><div class="team-workspace-comparison"><b>${escape(member.name)}</b><small>Shields ${enemy.shields?.A??1}–${enemy.shields?.B??1} · energy ${enemy.energy?.A||0}/${enemy.energy?.B||0}</small></div><div class="team-role-matchup-row">${rows.map(row=>{const result=row.cells[baselineSlot];return `<button type="button" class="team-role-matchup" data-workspace-battle="${baselineSlot}" data-workspace-opponent="${row.slot}"${result?'':' disabled'} aria-label="${escape(`${member.name} versus ${row.member.name}: ${result?options.resultLabel(result):'Not calculated'}. Open Battle.`)}"><img data-workspace-enemy="${row.slot}" alt=""><small class="team-role-matchup-name">${escape(row.member.name)}</small>${result?options.resultMarkup(result):'<span>?</span>'}</button>`;}).join('')}</div>${rows.some(row=>!row.cells[baselineSlot])?'<p>Prepare comparison matchups in Opponent & comparison conditions.</p>':''}`;
    }
    function sync(){
      workspace.dataset.workspaceView=view;
      const own=options.own(),enemy=options.opponent(),slots=selectedSlots();
      const state=options.rolesState(),candidates=state.analysis?.ready&&state.phase==='complete'?state.analysis.suggestions:[];
      const actual=options.trioIds().join(',');
      const sameMembers=(a,b)=>a.split(',').sort().join(',')===b.split(',').sort().join(',');
      const assigned=savedSelection?.source===fingerprint()&&typeof savedSelection.ids==='string'&&sameMembers(savedSelection.ids,actual)?savedSelection.ids:actual;
      const chosen=candidates.findIndex(c=>c.slots.map(slot=>own.team[slot]?.pokemonId).join(',')===(preview||assigned));
      if(preview&&chosen<0)preview=null;
      const active=chosen>=0?chosen:candidates.findIndex(c=>c.slots.map(slot=>own.team[slot]?.pokemonId).join(',')===assigned);
      const comparisons=compareCandidates(candidates);
      panels.trios.hidden=view!=='trios';panels.matchups.hidden=view!=='matchups';panels.farm.hidden=view!=='farm';
      nav.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.workspaceView===view)));
      const shownSlots=view==='matchups'&&active>=0?candidates[active].slots:assigned.split(',').map(id=>own.team.findIndex(member=>member?.pokemonId===id)).filter(slot=>slot>=0);
      current.innerHTML=`<div><small>${view==='matchups'&&preview&&preview!==assigned?'Preview trio':'Your trio'}</small><span>${shownSlots.map(slot=>`<span class="team-workspace-member">${sprite(own.team[slot],slot)}<b>${escape(own.team[slot].name)}</b></span>`).join('')||'<span class="team-workspace-no-trio">Choose three Pokémon from your team</span>'}</span></div><button type="button" data-workspace-change>${shownSlots.length===3?'Change trio':'Choose trio'}</button>`;
      current.hidden=view==='trios';manual.hidden=view!=='trios';manual.open=view==='trios';
      if(view==='matchups')panels.matchups.insertBefore(results,baseline);else $('teamTrioSuggestions').querySelector('.team-role-controls').after(results);
      results.querySelectorAll('.team-role-trio').forEach((card,index)=>{card.hidden=view==='farm'||view==='matchups'&&index!==active||view==='trios'&&comparisons[index]?.duplicate;});
      results.querySelectorAll('.team-role-trio').forEach((card,index)=>{
        const comparison= comparisons[index];
        if(comparison&&!comparison.duplicate){
          card.querySelector('header > b').textContent=comparison.styles.join(' · ');
          const explanation=explainCandidate(candidates[index],index?candidates[0]:null,own.team,enemy.team);
          let focus=card.querySelector('.team-workspace-explanation');
          if(!focus){focus=node('p');focus.className='team-workspace-explanation';card.querySelector('header').after(focus);}
          focus.textContent=explanation.focus;
          let tradeoff=card.querySelector('.team-workspace-tradeoff');
          if(!tradeoff){tradeoff=node('p');tradeoff.className='team-workspace-tradeoff';card.querySelector('.team-role-decision').after(tradeoff);}
          tradeoff.textContent=explanation.tradeoff;tradeoff.hidden=!explanation.tradeoff;
          const risk=card.querySelector('.team-role-risk-preview');
          let riskNames=risk.querySelector('.team-workspace-risk-names');
          if(!riskNames){riskNames=node('span');riskNames.className='team-workspace-risk-names';risk.querySelector(':scope > span').append(riskNames);}
          riskNames.textContent=explanation.riskNames;riskNames.hidden=!explanation.riskNames;
          let replies=card.querySelector('.team-workspace-replies');
          if(!replies){replies=node('button');replies.type='button';replies.className='team-workspace-replies';replies.dataset.roleOpen='replies';risk.after(replies);}
          replies.hidden=!explanation.replyRisks;
          replies.textContent=`View ${explanation.replyRisks} tested ${explanation.replyRisks===1?'reply':'replies'} that change a matchup`;
          let incomplete=card.querySelector('.team-workspace-reply-note');
          if(!incomplete){incomplete=node('p');incomplete.className='team-workspace-reply-note';replies.after(incomplete);}
          incomplete.hidden=explanation.replyRisks!==null;incomplete.textContent='Opponent reply checks are incomplete.';
          let metrics=card.querySelector('.team-workspace-metrics');
          if(!metrics){metrics=node('div');metrics.className='team-workspace-metrics';card.querySelector('.team-role-decision').after(metrics);}
          const labels=['2 answers','Switch hold','Closer · 1–0'],styles=['Balanced','Switch resilience','Shield closer'],descriptions=['Opponents with at least two winning answers at 1–1','Opponents held at all even shields; tested replies included when complete','Closer wins with a 1–0 shield advantage'];
          metrics.innerHTML=comparison.metrics.map((value,i)=>`<div class="${comparison.styles.includes(styles[i])?'is-priority':''}" title="${descriptions[i]}" aria-label="${descriptions[i]}: ${value}/${comparison.total}"><b>${value}/${comparison.total}</b><small>${labels[i]}</small></div>`).join('')+(comparison.sameMembers?'<span class="team-workspace-role-swap">Same three · different roles</span>':'');
          card.querySelectorAll('.team-role-pick').forEach((button,i)=>button.classList.toggle('is-role-change',comparison.sameMembers&&comparison.changedRoles[i]));
        }
        const selected=candidates[index].slots.map(slot=>own.team[slot]?.pokemonId).join(',')===assigned;
        card.classList.toggle('is-selected',selected);const use=card.querySelector('[data-role-trio]');use.setAttribute('aria-pressed',String(selected));use.textContent=selected?'Selected trio ✓':'Use trio';
        const detail=card.querySelector('.team-role-detail');
        card.querySelector('.team-role-lineup').after(detail);
        if(!detail.querySelector('.team-workspace-more')){
          const more=node('details',null,'<summary>Plan & analysis details</summary>');more.className='team-workspace-more';more.dataset.roleDetail=`more-${index}`;
          more.append(detail.querySelector('.team-role-detail-tabs'));
          ['plan','replies','conditions'].forEach(id=>more.append(detail.querySelector(`[data-role-panel="${id}"]`)));detail.append(more);
        }
        const switchPanel=detail.querySelector('[data-role-panel="switch"]');
        if(!switchPanel.querySelector('.team-workspace-switch-tabs')){
          const rows=[...switchPanel.querySelectorAll('.team-role-matchup-row')],key=candidates[index].slots.join(',');
          const controls=node('div',null,`<button type="button" data-switch-case="0">New counter · +${options.delay()}t</button><button type="button" data-switch-case="1">Opponent stays</button>`);controls.className='team-workspace-switch-tabs';controls.setAttribute('role','group');controls.setAttribute('aria-label','Switch opponent response');
          const apply=which=>{rows.forEach((row,i)=>row.hidden=i!==which);controls.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.switchCase)===which)));};
          controls.onclick=e=>{const button=e.target.closest('[data-switch-case]');if(button){const which=Number(button.dataset.switchCase);switchViews.set(key,which);apply(which);}};
          switchPanel.querySelector('.team-role-matchups').before(controls);apply(switchViews.get(key)||0);
          const reliability=switchPanel.querySelector('.team-role-reliability');
          const checks=node('details',null,`<summary>Across even shields · ${escape(reliability.querySelector('strong').textContent)}</summary>`);checks.dataset.roleDetail=`shields-${index}`;checks.append(reliability);switchPanel.append(checks);
          const route=switchPanel.querySelector('.team-role-route');if(route){const recovery=node('details',null,'<summary>After a lead loss</summary>');recovery.dataset.roleDetail=`recovery-${index}`;recovery.append(route);switchPanel.append(recovery);}
        }
      });
      baseline.hidden=view!=='matchups'||active>=0;
      if(!baseline.hidden){baseline.innerHTML=baselineMarkup(slots);baseline.querySelectorAll('[data-workspace-enemy]').forEach(img=>options.setSprite(img,enemy.team[Number(img.dataset.workspaceEnemy)]));}
      if(view==='matchups'&&active>=0){const card=results.querySelectorAll('.team-role-trio')[active];card.querySelector('.team-role-detail').open=true;}
      farmEmpty.hidden=slots.length===3;farmEmpty.textContent='Choose three Pokémon in Which three? to check farm routes.';
      const rows=options.rows(),prepared=slots.length===3&&rows.length&&rows.every(row=>slots.every(slot=>!!row.cells[slot]));
      farmPrepare.hidden=slots.length!==3||!!prepared;farmPrepare.querySelector('button').disabled=$('teamOpponentAnalyze').disabled;
      farmPrepare.querySelector('button').textContent=$('teamOpponentCancel').hidden?'Prepare comparison matchups':'Preparing matchups…';
      const comparison=$('teamWorkspaceFarmConditions')||node('p','teamWorkspaceFarmConditions');
      if(!comparison.parentElement)farmPrepare.after(comparison);
      comparison.textContent=`Comparison · shields ${enemy.shields?.A??1}–${enemy.shields?.B??1} · energy ${enemy.energy?.A||0}/${enemy.energy?.B||0}`;comparison.hidden=slots.length!==3;
      current.querySelectorAll('[data-workspace-sprite]').forEach(img=>options.setSprite(img,own.team[Number(img.dataset.workspaceSprite)]));
      baseline.querySelectorAll('[data-workspace-sprite]').forEach(img=>options.setSprite(img,own.team[Number(img.dataset.workspaceSprite)]));
      if(!ownTouched)ownSetup.open=true;
      if(!own.team.some(Boolean))ownSetup.open=true;if(!enemy.team.some(Boolean))setup.open=true;
      if(!modeTouched)mode=enemy.team.some(Boolean)?'team':'meta';
      modes.dataset.analysisMode=mode;opponent.open=true;metaTools.open=true;opponent.hidden=mode!=='team';metaTools.hidden=mode!=='meta';
      modeTabs.querySelectorAll('[data-analysis-mode]').forEach(button=>{const selected=button.dataset.analysisMode===mode;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;});
      const cup=options.cup?.(), cupIssue=cup?.comparisonIssue;
      metaIntro.querySelector('h3').textContent=cup?'Test your team against the cup meta':'Test your team against the Meta';
      metaIntro.querySelector('p').textContent=cup
        ?'Check coverage and find eligible teammates against the opponents selected in Cup Builder.'
        :'Choose the field and shields, then prepare matchups to see your coverage.';
      modeTabs.querySelector('#teamMode-meta span').textContent=cup?'Check coverage & improve your roster':'Check coverage & improve your six';
      const dirty=!!accepted&&accepted!==inputKey(),ready=!!accepted&&!dirty&&!cupIssue;
      if(dirty){rememberContext();editing=true;}
      setup.hidden=!editing;recap.hidden=editing;
      manual.hidden=!editing||!!cupIssue;manual.open=true;
      current.hidden=editing||view==='trios';nav.hidden=editing||!ready;
      Object.entries(panels).forEach(([id,panel])=>panel.hidden=editing||!ready||view!==id);
      const ownCount=own.team.filter(Boolean).length,enemyCount=enemy.team.filter(Boolean).length;
      $('teamOpponentCount').textContent=`${enemyCount} of ${cupRules()?.rosterSize??6} selected`;
      $('teamOpponentShare').hidden=!!cup;
      $('teamOpponentStatus').hidden=!!cupIssue;
      actions.querySelector('[data-analyze]').disabled=!!pending||!!cupIssue;
      actions.querySelector('[data-analyze]').textContent=pending?'Analyzing…':ownCount<3?'Add your Pokémon':!enemyCount?'Add opponent':dirty?'Update analysis':'Analyze';
      actions.querySelector('[data-cancel]').hidden=!pending;
      actions.querySelector('[role=status]').textContent=cupIssue||(pending?(pending.phase==='comparison'?$('teamOpponentStatus').textContent:$('teamRolesStatus').textContent):flowError|| (ownCount<3?`${ownCount}/6 on your team · add at least three to analyze.`:!enemyCount?'Add the roster you want to face.':dirty?'Setup changed · update the analysis.':state.phase==='error'?state.error:ready?'Your analysis is ready.':'Ready to analyze · manual trio is optional.'));
      teamIntro.querySelector('h3').textContent=cup?'Prepare your cup trio':'Prepare your trio';
      teamIntro.querySelector('p').textContent=editing?(cupIssue?'Set up two rosters that meet the cup rules.':ownCount<3?'Start with your team, then add the opponent.':!enemyCount?'Add the opposing Pokémon to find your best trios.':'Check the conditions, then press Analyze.'):resumeNotice||(view==='trios'?'Compare trios, then select Use trio.':view==='matchups'?'Pick Lead, Switch or Closer, then tap an opponent.':'Choose the losing matchup to see who can farm.');
      recap.innerHTML=`<div class="team-workspace-recap-roster">${enemy.team.map((member,slot)=>member?`<img data-recap-sprite="${slot}" alt="${escape(member.name)}" title="${escape(member.name)}">`:'').join('')}</div><span>Shields ${enemy.shields.A}–${enemy.shields.B} · energy ${enemy.energy.A}/${enemy.energy.B} · reaction ${options.delay()}t</span><button type="button" class="secondary">Edit setup</button>`;
      recap.querySelectorAll('[data-recap-sprite]').forEach(img=>options.setSprite(img,enemy.team[Number(img.dataset.recapSprite)]));
      if(farmRestore&&!editing&&view==='farm'&&options.farmState().phase==='complete'){
        const saved=farmRestore;farmRestore=null;
        queueMicrotask(()=>{
          const loss=own.team.findIndex(member=>member?.pokemonId===saved.farmLoss),foe=enemy.team.findIndex(member=>member?.pokemonId===saved.farmFoe);
          $('teamTrioFarmResults').querySelector(`[data-farm-loss="${loss}"][aria-pressed=false]`)?.click();
          $('teamTrioFarmResults').querySelector(`[data-farm-foe="${foe}"][aria-pressed=false]`)?.click();
        });
      }
      advance();
    }
    nav.onclick=e=>{const button=e.target.closest('[data-workspace-view]');if(button)show(button.dataset.workspaceView);};
    ownSetup.addEventListener('click',()=>ownTouched=true);
    current.onclick=e=>{if(e.target.closest('[data-workspace-change]')){rememberContext();preview=null;editing=true;sync();manual.open=true;manual.scrollIntoView({block:'nearest'});}};
    baseline.onclick=e=>{const pick=e.target.closest('[data-workspace-slot]');if(pick){baselineSlot=Number(pick.dataset.workspaceSlot);sync();baseline.querySelector(`[data-workspace-slot="${baselineSlot}"]`).focus({preventScroll:true});}const battle=e.target.closest('[data-workspace-battle]');if(battle)options.battle(Number(battle.dataset.workspaceBattle),Number(battle.dataset.workspaceOpponent));};
    function inspect(data){
      const state=options.rolesState(),scenario=root.PvPeakTeamRoles.scenarios(options.delay()).find(s=>s.id===data.scenario);
      const result=state.results.get(root.PvPeakTeamRoles.cellKey(data.slot,data.enemy,scenario));if(!result)return;
      const own=options.own().team[data.slot],enemy=options.opponent().team[data.enemy];
      lastMatchup={own:own.pokemonId,enemy:enemy.pokemonId,scenario:data.scenario};
      let dialog=$('teamWorkspaceMatchupDialog');if(!dialog){dialog=node('dialog','teamWorkspaceMatchupDialog');dialog.className='team-workspace-dialog';document.body.append(dialog);}
      const outcome=result.details.outcome==='A'?'Win':result.details.outcome==='B'?'Loss':result.details.outcome==='draw'?'Draw':'Unresolved';
      const sensitive=root.PvPeakTeamRoles.sensitive(result),cmp=root.PvPeakCmpDependencyUI.dependent(result.cmpDependency);
      dialog.setAttribute('aria-label',`${own.name} versus ${enemy.name} matchup details`);
      dialog.innerHTML=`<div class="team-workspace-dialog-head"><h3>${escape(own.name)} vs ${escape(enemy.name)}</h3><button type="button" data-dialog-close aria-label="Close matchup details">×</button></div><div class="team-workspace-dialog-pair"><img data-dialog-own alt="${escape(own.name)}"><b>${outcome}</b><img data-dialog-enemy alt="${escape(enemy.name)}"></div><p>Shields ${scenario.a}–${scenario.b}${scenario.delay?` · switch +${scenario.delay}t`:''}${scenario.bankFoeFast?' · foe +1 Fast energy':''}</p>${cmp?'<button type="button" class="team-workspace-cmp" data-dialog-cmp>⇄ CMP can change the result</button>':''}${sensitive?'<div class="team-workspace-reply"><b>! A tested reply can change this result</b><button type="button" data-dialog-reply>View alternative in Battle ↗</button></div>':''}<button type="button" class="team-workspace-battle" data-dialog-battle>Open in Battle ↗</button>`;
      options.setSprite(dialog.querySelector('[data-dialog-own]'),own);options.setSprite(dialog.querySelector('[data-dialog-enemy]'),enemy);
      dialog.onclick=e=>{if(e.target.closest('[data-dialog-close]'))dialog.close();if(e.target.closest('[data-dialog-cmp]')){dialog.close();root.PvPeakCmpDependencyUI.show(result.cmpDependency,{A:own.name,B:enemy.name});}if(e.target.closest('[data-dialog-battle]')||e.target.closest('[data-dialog-reply]')){const evidence=e.target.closest('[data-dialog-reply]')?result.sensitivity.evidence:null;dialog.close();options.roleBattle(data.slot,data.enemy,data.scenario,evidence);}};
      dialog.showModal();dialog.querySelector('[data-dialog-close]').focus();
    }
    function clearSelection(){preview=null;lastViewedLineup=null;if(returnContext)returnContext={view:selectedSlots().length===3?'matchups':'trios',lineup:null,role:'lead'};if(!cupRules()){savedSelection=null;try{localStorage.removeItem(selectionKey);}catch(_){}}sync();}
    sync();return {sync,show,showMatchups,inspect,clearSelection,selectMode};
  }};
  if(typeof module==='object'&&module.exports)module.exports=root.PvPeakTeamWorkspace;
})(globalThis);
