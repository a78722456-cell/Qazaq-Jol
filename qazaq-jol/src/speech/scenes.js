const covers = [mapCover, bagCover, storyCover]

function initialScene(t,demo){
  if(t.type==='route') return {place:null,pathShown:false}
  if(t.type==='description') return {open:false,detail:null}
  return {order:demo?[...t.expectedContent.order]:shuffled(t.expectedContent.order),chosen:null,note:''}
}
function sceneController(panel,t,state,getFeedback,translated){
  let player
  function paint(focus){
    player?.dispose()
    const feedback = getFeedback()
    const data = {...state,translated:translated(),locked:!!feedback}
    const render = {route:drawMap, description:drawBag, sequence:drawStory}[t.type]
    panel.innerHTML = render(t,data,feedback)
    if(t.type==='route'){
      player = pathPlayer(panel)
      if(state.pathShown || feedback) player.play(true)
    }
    if(focus) panel.querySelector(focus)?.focus({preventScroll:true})
  }
  function choose(place){
    state.place = place
    panel.querySelectorAll('[data-place]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.place===place))
    panel.querySelector('.scene-note').textContent = t.places[place].join(' — ')
  }
  function swap(i,j){
    if(!state.order[i] || !state.order[j]) return
    ;[state.order[i],state.order[j]]=[state.order[j],state.order[i]]
    state.note = 'Картинки поменялись местами.'
    state.chosen = null
    paint(`[data-index="${j}"] .pic`)
  }
  function click(e){
    const btn = e.target.closest('button')
    if(!btn){
      const map = e.target.closest('.map')
      if(!map) return
      const rect = map.getBoundingClientRect()
      const x=(e.clientX-rect.left)*800/rect.width, y=(e.clientY-rect.top)*560/rect.height
      if(x>535 && x<760 && y<148) choose('library')
      else if(x<164 && y>397) choose('school')
      else if(x<209 && y>257 && y<397) choose('park')
      else if(x<285 && y<228) choose('crossroad')
      return
    }
    const {act,place,item,move} = btn.dataset
    if(place) return choose(place)
    if(item){
      state.detail = item
      return paint('[data-act=close-detail]')
    }
    if(btn.closest('.event') && !getFeedback()){
      const i=Number(btn.closest('.event').dataset.index)
      if(move) return swap(i,i+Number(move))
      if(state.chosen!==null && state.chosen!==i) return swap(state.chosen,i)
      state.chosen=state.chosen===i?null:i
      state.note=state.chosen===null?'':'Теперь выбери вторую картинку.'
      return paint(`[data-index="${i}"] .pic`)
    }
    switch(act){
      case 'path': state.pathShown=true; player.play(); break
      case 'reset': state.pathShown=false; player.reset(); break
      case 'open-bag':
        state.open=!state.open
        state.detail=null
        paint('[data-act=open-bag]')
        break
      case 'close-detail': {
        const prev=state.detail
        state.detail=null
        paint(`[data-item="${prev}"]`)
        break
      }
      case 'check':
        state.note=state.order.join()===t.expectedContent.order.join()?
          'Картинки в правильном порядке.':'Проверь время на картинках и попробуй ещё раз.'
        paint('[data-act=check]')
        break
      case 'shuffle': {
        const before=state.order.join()
        state.order=shuffled(t.expectedContent.order)
        if(before===state.order.join()){
          state.order.push(state.order.shift())
          if(state.order.join()===t.expectedContent.order.join()) state.order.push(state.order.shift())
        }
        state.chosen=null
        state.note=''
        paint('[data-act=shuffle]')
      }
    }
  }
  paint()
  return {paint,click,dispose(){player?.dispose()}}
}
