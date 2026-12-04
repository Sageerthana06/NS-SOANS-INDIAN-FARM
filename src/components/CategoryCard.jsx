import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { getCategoryImage } from '../data/categoryImageMap';

export default function CategoryCard({ category }) {
  const imageUrl = getCategoryImage(category);
  const prefersReducedMotion = useReducedMotion();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [tiltStyle, setTiltStyle] = useState({});

  const handleMouseMove = (e) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const rotateX = Number((-y * 5).toFixed(2));
    const rotateY = Number((x * 5).toFixed(2));
    setTiltStyle({
      transform: `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-6px)`,
      transition: 'transform 130ms ease-out'
    });
  };

  const handleMouseLeave = () => {
    if (prefersReducedMotion) return;
    setTiltStyle({
      transform: 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)',
      transition: 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)'
    });
  };

  return (
    <div
      className="h-full"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={tiltStyle}
    >
      <Link
        to={`/shop?category=${encodeURIComponent(category.slug)}`}
        className="group relative h-72 sm:h-80 rounded-2xl sm:rounded-3xl overflow-hidden border border-gold-500/20 shadow-md hover:shadow-luxury-hover transition-all duration-500 flex flex-col justify-end p-3 sm:p-6 card-hover-3d"
      >
        {!imgLoaded && (
          <div className="absolute inset-0 bg-forest-950 animate-shimmer pointer-events-none" aria-hidden="true" />
        )}
        {/* Background Image with Zoom on Hover */}
        <img
          src={imageUrl}
          alt={category.name}
          onLoad={() => setImgLoaded(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center group-hover:scale-110 transition-all duration-700 ease-out select-none ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = `/images/categories/${category.slug}.webp`;
            setImgLoaded(true);
          }}
        />

        {/* Dark Vignette Gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/60 to-transparent opacity-85 group-hover:opacity-90 transition-opacity duration-500" />

        {/* Decorative Gold Border Line on hover */}
        <div className="absolute inset-0 border-2 border-gold-400/0 group-hover:border-gold-400/40 rounded-2xl sm:rounded-3xl transition-all duration-300 pointer-events-none" />

        {/* Content */}
        <div className="relative z-10 min-w-0">
          <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2 mb-2">
            <span className="max-w-full break-words px-2 py-1 rounded-full text-[9px] sm:text-[10px] leading-tight font-bold tracking-wider uppercase bg-gold-500 text-forest-950 shadow-sm">
              {category.badge}
            </span>
            <span className="text-[10px] sm:text-xs text-gold-300 font-medium whitespace-nowrap">
              {category.itemCount} Products
            </span>
          </div>

          <h3 className="text-base sm:text-xl leading-tight sm:leading-normal font-bold font-serif text-white mb-1.5 break-words group-hover:text-gold-200 transition-colors">
            {category.name}
          </h3>

          <p className="text-[11px] sm:text-xs text-cream-200 line-clamp-2 mb-3 sm:mb-4 font-normal leading-relaxed opacity-90">
            {category.description}
          </p>

          <div className="inline-flex items-center gap-1 sm:gap-2 text-[10px] sm:text-xs font-bold text-gold-300 group-hover:text-white transition-colors">
            <span>Explore Collection</span>
            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 group-hover:translate-x-1.5 transition-transform duration-300" />
          </div>
        </div>
      </Link>
    </div>
  );
}

