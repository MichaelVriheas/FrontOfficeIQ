(function(){
 function go(){const id=location.hash==="#takeaways"?"takeaways":"home";document.querySelectorAll(".slide").forEach(s=>{const on=s.id===id;s.classList.toggle("on",on);s.setAttribute("aria-hidden",String(!on));if(on)s.scrollTop=0;});}
 window.addEventListener("hashchange",go);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&location.hash==="#takeaways")location.hash="home";});
 go();
})();
