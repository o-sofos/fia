import { body, h1, head, html, main, meta, title } from "fia";


export default () => html({ lang: "en" }, ()=>{
    head(()=>{
        title("Playground")
        meta({content: "width=device-width, initial-scale=1", name: "viewport"})
    })
    body(()=>{
        main(()=>{
            h1("Playground")
        })
    })
})
