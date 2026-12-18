import {StrictMode,useState} from 'react'
import {createRoot} from 'react-dom/client'
import ReactExample from '../examples/ReactExample'
function Test(){
 const [on,set]=useState(true)
 return <><button id="toggle" onClick={()=>set(!on)}>Переключить</button>{on&&<ReactExample src="../dist/embed/qazaq-jol.js"/>}</>
}
createRoot(document.getElementById('test')!).render(<StrictMode><Test/></StrictMode>)
