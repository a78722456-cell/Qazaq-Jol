'use client'
import { useEffect, useRef, useState } from 'react'
import type { Jol, Options, Trip } from '../src/integration/types'

const pending = new Map<string,Promise<Jol>>()
function load(src:string):Promise<Jol>{
  if(window.QazaqJol)return Promise.resolve(window.QazaqJol)
  const existing=pending.get(src)
  if(existing)return existing
  const promise=new Promise<Jol>((resolve,reject)=>{
    const tag=document.createElement('script')
    const fail=()=>{
      pending.delete(src)
      tag.remove()
      reject(new Error('Не удалось загрузить карту'))
    }
    tag.onerror=fail
    tag.onload=()=>window.QazaqJol?resolve(window.QazaqJol):fail()
    tag.src=src
    document.head.append(tag)
  })
  pending.set(src,promise)
  return promise
}
export default function ReactExample({src,options}:{src:string;options?:Options}){
  const ref=useRef<HTMLDivElement>(null)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    let stopped=false,trip:Trip|undefined
    setFailed(false)
    load(src).then(api=>{
      if(!stopped&&ref.current)trip=api.mount(ref.current,options)
    }).catch(()=>{if(!stopped)setFailed(true)})
    return ()=>{ stopped=true;trip?.destroy() }
  },[src,options])
  return <>{failed&&<p role="alert">Не удалось открыть карту</p>}
    <div ref={ref} style={{height:'85dvh',minHeight:480}}/></>
}
