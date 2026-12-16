import React, { useState, useMemo, useCallback } from "react";
import ProductCard from "./ProductCard";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "./ui/pagination";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { ChevronDown, Filter, SlidersHorizontal } from "lucide-react";
import { useToast } from "./ui/use-toast";

interface Product {
  id: string;
  title: string;
  price: number;
  condition: "new" | "used" | "refurbished";
  image: string;
  images?: string[];
  seller: {
    name: string;
    rating: number;
    location: string;
    phoneNumber?: string;
    showPhoneNumber?: boolean;
    enableWhatsApp?: boolean;
  };
}

interface ProductGridProps {
  products?: Product[];
  title?: string;
  showFilters?: boolean;
}

const ProductGrid = ({
  products = [],
  title = "Featured Products",
  showFilters = true,
}: ProductGridProps) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [sortBy, setSortBy] = useState("newest");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const { toast } = useToast();

  // Never fabricate listings or product photos when live data is unavailable.
  const mockProducts: Product[] = [];

  const displayProducts = useMemo(
    () => (products.length > 0 ? products : mockProducts),
    [products, mockProducts],
  );

  // Pagination logic
  const productsPerPage = 8;
  const currentProducts = useMemo(() => {
    const indexOfLastProduct = currentPage * productsPerPage;
    const indexOfFirstProduct = indexOfLastProduct - productsPerPage;
    return displayProducts.slice(indexOfFirstProduct, indexOfLastProduct);
  }, [displayProducts, currentPage]);

  const totalPages = Math.ceil(displayProducts.length / productsPerPage);

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
    // Use requestAnimationFrame for better performance
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }, []);

  const handleSortChange = (value: string) => {
    setSortBy(value);
    // Sorting logic would be implemented here
  };

  const toggleMobileFilters = () => {
    setShowMobileFilters(!showMobileFilters);
  };

  return (
    <div className="w-full bg-background py-8 px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold">{title}</h2>

            {showFilters && (
              <div className="flex items-center space-x-2">
                <div className="hidden md:flex items-center space-x-2">
                  <span className="text-sm text-muted-foreground">
                    Sort by:
                  </span>
                  <Select value={sortBy} onValueChange={handleSortChange}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="newest">Newest First</SelectItem>
                      <SelectItem value="oldest">Oldest First</SelectItem>
                      <SelectItem value="price-low">
                        Price: Low to High
                      </SelectItem>
                      <SelectItem value="price-high">
                        Price: High to Low
                      </SelectItem>
                      <SelectItem value="rating">Highest Rated</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="md:hidden"
                  onClick={toggleMobileFilters}
                >
                  <Filter className="h-4 w-4 mr-2" />
                  Filters
                </Button>

                <Button variant="outline" size="sm" className="hidden md:flex">
                  <SlidersHorizontal className="h-4 w-4 mr-2" />
                  Advanced Filters
                </Button>
              </div>
            )}
          </div>

          {showMobileFilters && (
            <div className="md:hidden p-4 border rounded-md bg-muted/20">
              <div className="flex flex-col space-y-4">
                <div className="flex flex-col space-y-2">
                  <span className="text-sm font-medium">Sort by:</span>
                  <Select value={sortBy} onValueChange={handleSortChange}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="newest">Newest First</SelectItem>
                      <SelectItem value="oldest">Oldest First</SelectItem>
                      <SelectItem value="price-low">
                        Price: Low to High
                      </SelectItem>
                      <SelectItem value="price-high">
                        Price: High to Low
                      </SelectItem>
                      <SelectItem value="rating">Highest Rated</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button variant="outline" size="sm" className="w-full">
                  <SlidersHorizontal className="h-4 w-4 mr-2" />
                  Advanced Filters
                </Button>
              </div>
            </div>
          )}

          {/* Product grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {currentProducts.map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                title={product.title}
                price={product.price}
                condition={product.condition}
                image={product.image}
                images={product.images}
                sellerName={product.seller.name}
                sellerRating={product.seller.rating}
                location={product.seller.location}
                phoneNumber={product.seller.phoneNumber}
                showPhoneNumber={product.seller.showPhoneNumber}
                enableWhatsApp={product.seller.enableWhatsApp}
                isPremium={product.id === "1" || product.id === "5"}
                isFeatured={product.id === "2" || product.id === "7"}
                onReport={(id) => {
                  toast({
                    title: "Produit signalé",
                    description: "Merci pour votre signalement. Nous allons l'examiner.",
                  });
                }}
              />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <Pagination className="mt-8">
              <PaginationContent>
                {currentPage > 1 && (
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => handlePageChange(currentPage - 1)}
                    />
                  </PaginationItem>
                )}

                {Array.from({ length: totalPages }).map((_, index) => {
                  const page = index + 1;
                  // Show current page, first page, last page, and one page before and after current
                  if (
                    page === 1 ||
                    page === totalPages ||
                    page === currentPage ||
                    page === currentPage - 1 ||
                    page === currentPage + 1
                  ) {
                    return (
                      <PaginationItem key={page}>
                        <PaginationLink
                          isActive={page === currentPage}
                          onClick={() => handlePageChange(page)}
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    );
                  }

                  // Show ellipsis for gaps
                  if (
                    (page === 2 && currentPage > 3) ||
                    (page === totalPages - 1 && currentPage < totalPages - 2)
                  ) {
                    return <PaginationItem key={page}>...</PaginationItem>;
                  }

                  return null;
                })}

                {currentPage < totalPages && (
                  <PaginationItem>
                    <PaginationNext
                      onClick={() => handlePageChange(currentPage + 1)}
                    />
                  </PaginationItem>
                )}
              </PaginationContent>
            </Pagination>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductGrid;
