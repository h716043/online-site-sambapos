export function triggerFlyAnimation(startElement: HTMLElement, targetId: string = 'nav-cart') {
  const target = document.getElementById(targetId);
  if (!startElement || !target) return;

  const startRect = startElement.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();

  // Create flying particle
  const particle = document.createElement('div');
  particle.style.position = 'fixed';
  particle.style.left = `${startRect.left + startRect.width / 2 - 10}px`;
  particle.style.top = `${startRect.top + startRect.height / 2 - 10}px`;
  particle.style.width = '20px';
  particle.style.height = '20px';
  particle.style.borderRadius = '50%';
  particle.style.backgroundColor = 'var(--primary, #ff6b35)';
  particle.style.boxShadow = '0 0 10px rgba(255, 107, 53, 0.8)';
  particle.style.zIndex = '9999';
  particle.style.pointerEvents = 'none';
  particle.style.transition = 'all 0.6s cubic-bezier(0.19, 1, 0.22, 1)';
  particle.style.transform = 'scale(1)';
  particle.style.opacity = '1';

  document.body.appendChild(particle);

  // Trigger browser layout before changing properties for transition
  requestAnimationFrame(() => {
    particle.style.left = `${targetRect.left + targetRect.width / 2 - 10}px`;
    particle.style.top = `${targetRect.top + targetRect.height / 2 - 10}px`;
    particle.style.transform = 'scale(0.3)';
    particle.style.opacity = '0.7';
  });

  // Remove particle on transition completion and trigger bounce on target
  particle.addEventListener('transitionend', () => {
    particle.remove();
    
    // Trigger target bounce animation
    target.style.transition = 'transform 0.15s ease-in-out';
    target.style.transform = 'scale(1.2)';
    
    setTimeout(() => {
      target.style.transform = 'scale(0.9)';
      setTimeout(() => {
        target.style.transform = 'scale(1)';
      }, 150);
    }, 150);
  });
}
