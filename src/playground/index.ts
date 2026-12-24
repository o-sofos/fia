import { body, head, html, meta } from "fia";


export default () => html({ lang: "en" }, ()=>{
    head(()=>{
        meta({content: "width=device-width, initial-scale=1", name: "viewport"})
    })
    body(()=>{})
})
