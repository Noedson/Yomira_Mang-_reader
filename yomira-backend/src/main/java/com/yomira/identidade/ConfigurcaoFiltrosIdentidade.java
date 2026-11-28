package com.yomira.identidade;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class ConfigurcaoFiltrosIdentidade {

    @Bean
    FilterRegistrationBean<FiltroAutenticacaoJwt> desabilitarRegistroServletDoFiltroJwt(
            FiltroAutenticacaoJwt filtro) {
        FilterRegistrationBean<FiltroAutenticacaoJwt> registro = new FilterRegistrationBean<>(filtro);
        registro.setEnabled(false);
        return registro;
    }

}
