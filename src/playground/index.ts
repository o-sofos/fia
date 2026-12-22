import { button, div, main } from "fia";


export default () => {
    return div({onclick: ({currentTarget}) => {
        const buttons = currentTarget.querySelectorAll("button");

    buttons.forEach(button => {
        
    }},()=>{
        button({id: "increase", textContent: "Increase"});
        button({id: "decrease", textContent: "Decrease"});
    });
};
